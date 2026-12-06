import "server-only"

import { and, asc, desc, eq, gte, inArray, isNull, lte, or, sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { notifications, rentalMessages, rentalRequests, rentalReviews } from "@/lib/db/schema"
import type { RentalMessage, RentalOverview, ShopRatingSummary } from "@/lib/abang"

function getManilaDate() {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date())
  const value = (name: string) => parts.find((part) => part.type === name)?.value ?? ""
  return `${value("year")}-${value("month")}-${value("day")}`
}

function addCalendarDays(date: string, days: number) {
  const result = new Date(`${date}T00:00:00.000Z`)
  result.setUTCDate(result.getUTCDate() + days)
  return result.toISOString().slice(0, 10)
}

function formatDueDate(date: string) {
  return new Intl.DateTimeFormat("en-PH", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(`${date}T12:00:00.000Z`))
}

async function ensureRentalDueNotifications(userId: string) {
  const today = getManilaDate()
  const dueThrough = addCalendarDays(today, 2)
  const dueRequests = await db
    .select({
      id: rentalRequests.id,
      renterUserId: rentalRequests.renterUserId,
      ownerUserId: rentalRequests.ownerUserId,
      itemName: rentalRequests.itemName,
      customerName: rentalRequests.customerName,
      endDate: rentalRequests.endDate,
    })
    .from(rentalRequests)
    .where(
      and(
        eq(rentalRequests.status, "Approved"),
        gte(rentalRequests.endDate, today),
        lte(rentalRequests.endDate, dueThrough),
        or(
          eq(rentalRequests.renterUserId, userId),
          eq(rentalRequests.ownerUserId, userId),
        ),
      ),
    )

  if (dueRequests.length === 0) return

  const dueNotifications = dueRequests.flatMap((request) => [
    {
      id: `rental-due:${request.id}:${request.renterUserId}`,
      userId: request.renterUserId,
      type: "rental_due" as const,
      title: "Rental due soon",
      message: `${request.itemName} is due back on ${formatDueDate(request.endDate)}.`,
      relatedRequestId: request.id,
    },
    {
      id: `rental-due:${request.id}:${request.ownerUserId}`,
      userId: request.ownerUserId,
      type: "rental_due" as const,
      title: "Rental due soon",
      message: `${request.itemName} is due back on ${formatDueDate(request.endDate)} from ${request.customerName}.`,
      relatedRequestId: request.id,
    },
  ])

  await db.insert(notifications).values(dueNotifications).onConflictDoNothing()
}

export async function getOwnerShopRating(ownerUserId: string): Promise<ShopRatingSummary> {
  const [summary] = await db
    .select({
      average: sql<number>`COALESCE(AVG(${rentalReviews.rating}), 0)`,
      count: sql<number>`COUNT(*)`,
    })
    .from(rentalReviews)
    .innerJoin(rentalRequests, eq(rentalReviews.requestId, rentalRequests.id))
    .where(
      and(
        eq(rentalRequests.ownerUserId, ownerUserId),
        eq(rentalRequests.status, "Completed"),
        eq(rentalReviews.reviewType, "item"),
      ),
    )

  return {
    average: Number(summary?.average ?? 0),
    count: Number(summary?.count ?? 0),
  }
}

export async function getRentalOverviewForUser(
  userId: string,
  {
    createDueNotifications = true,
    includeShopRating = false,
  }: { createDueNotifications?: boolean; includeShopRating?: boolean } = {},
): Promise<RentalOverview> {
  const [, rows, shopRating] = await Promise.all([
    createDueNotifications ? ensureRentalDueNotifications(userId) : Promise.resolve(),
    db
      .select()
      .from(rentalRequests)
      .where(
        or(
          eq(rentalRequests.renterUserId, userId),
          and(
            eq(rentalRequests.ownerUserId, userId),
            isNull(rentalRequests.ownerDeletedAt),
          ),
        ),
      )
      .orderBy(desc(rentalRequests.createdAt)),
    includeShopRating ? getOwnerShopRating(userId) : Promise.resolve(undefined),
  ])

  const requestIds = rows.map((request) => request.id)
  const renterUserIds = Array.from(new Set(
    rows
      .filter((request) => request.ownerUserId === userId)
      .map((request) => request.renterUserId),
  ))

  const [messageRows, reviewRows, renterRatingRows] = await Promise.all([
    requestIds.length === 0
      ? Promise.resolve([])
      : db
          .select({
            id: rentalMessages.id,
            requestId: rentalMessages.requestId,
            senderUserId: rentalMessages.senderUserId,
            senderName: rentalMessages.senderName,
            senderRole: rentalMessages.senderRole,
            body: rentalMessages.body,
            createdAt: rentalMessages.createdAt,
          })
          .from(rentalMessages)
          .innerJoin(rentalRequests, eq(rentalMessages.requestId, rentalRequests.id))
          .where(
            and(
              inArray(rentalMessages.requestId, requestIds),
              or(
                eq(rentalRequests.renterUserId, userId),
                eq(rentalRequests.ownerUserId, userId),
              ),
            ),
          )
          .orderBy(asc(rentalMessages.createdAt)),
    requestIds.length === 0
      ? Promise.resolve([])
      : db
          .select({
            id: rentalReviews.id,
            requestId: rentalReviews.requestId,
            itemId: rentalReviews.itemId,
            itemName: rentalRequests.itemName,
            storeName: rentalRequests.storeName,
            reviewerUserId: rentalReviews.reviewerUserId,
            reviewerName: rentalReviews.reviewerName,
            targetUserId: rentalReviews.targetUserId,
            reviewType: rentalReviews.reviewType,
            rating: rentalReviews.rating,
            comment: rentalReviews.comment,
            createdAt: rentalReviews.createdAt,
          })
          .from(rentalReviews)
          .innerJoin(rentalRequests, eq(rentalReviews.requestId, rentalRequests.id))
          .where(inArray(rentalReviews.requestId, requestIds))
          .orderBy(desc(rentalReviews.createdAt)),
    renterUserIds.length === 0
      ? Promise.resolve([])
      : db
          .select({
            targetUserId: rentalReviews.targetUserId,
            rating: rentalReviews.rating,
          })
          .from(rentalReviews)
          .where(
            and(
              inArray(rentalReviews.targetUserId, renterUserIds),
              eq(rentalReviews.reviewType, "renter"),
            ),
          ),
  ])

  const reviewsByRequest = new Map<string, typeof reviewRows>()
  for (const review of reviewRows) {
    const reviews = reviewsByRequest.get(review.requestId) ?? []
    reviews.push(review)
    reviewsByRequest.set(review.requestId, reviews)
  }

  const ratingsByRenter = new Map<string, { total: number; count: number }>()
  for (const review of renterRatingRows) {
    if (!review.targetUserId) continue
    const summary = ratingsByRenter.get(review.targetUserId) ?? { total: 0, count: 0 }
    summary.total += review.rating
    summary.count += 1
    ratingsByRenter.set(review.targetUserId, summary)
  }

  const messagesByRequest = new Map<string, RentalMessage[]>()
  for (const message of messageRows) {
    const messages = messagesByRequest.get(message.requestId) ?? []
    messages.push({
      id: message.id,
      sender: message.senderRole,
      senderName: message.senderName,
      text: message.body,
      sentAt: message.createdAt.toISOString(),
    })
    messagesByRequest.set(message.requestId, messages)
  }

  const notificationRows = await db
    .select()
    .from(notifications)
    .where(
      and(
        eq(notifications.userId, userId),
        sql`${notifications.type} <> ${"score_update"}`,
      ),
    )
    .orderBy(desc(notifications.createdAt))
    .limit(50)

  return {
    requests: rows.map((request) => {
      const renterRating = request.ownerUserId === userId
        ? ratingsByRenter.get(request.renterUserId)
        : undefined

      return {
        id: request.id,
        itemId: request.itemId,
        itemName: request.itemName,
        store: request.storeName,
        customerName: request.customerName,
        startDate: request.startDate,
        endDate: request.endDate,
        status: request.status,
        returnedAt: request.returnedAt?.toISOString() ?? null,
        ownerArchived: request.ownerUserId === userId && request.ownerArchivedAt !== null,
        chatArchived: request.renterUserId === userId && request.renterChatArchivedAt !== null,
        renterRatingAverage: renterRating ? renterRating.total / renterRating.count : 0,
        renterRatingCount: renterRating?.count ?? 0,
        itemReviewSubmitted: (reviewsByRequest.get(request.id) ?? []).some((review) => review.reviewType === "item"),
        renterReviewSubmitted: (reviewsByRequest.get(request.id) ?? []).some((review) => review.reviewType === "renter"),
        messages: messagesByRequest.get(request.id) ?? [],
      }
    }),
    notifications: notificationRows.map((notification) => ({
        id: notification.id,
        type: notification.type,
        title: notification.title,
        message: notification.message,
        relatedRequestId: notification.relatedRequestId ?? undefined,
        read: notification.read,
        createdAt: notification.createdAt.toISOString(),
      })),
    receivedReviews: reviewRows
      .filter((review) => review.targetUserId === userId && review.reviewType === "renter")
      .map((review) => ({
        id: review.id,
        requestId: review.requestId,
        itemId: review.itemId,
        itemName: review.itemName,
        storeName: review.storeName,
        reviewType: review.reviewType,
        reviewerName: review.reviewerName,
        rating: review.rating,
        comment: review.comment,
        createdAt: review.createdAt.toISOString(),
      })),
    ...(shopRating ? { shopRating } : {}),
  }
}
