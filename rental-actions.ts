"use server"

import { randomUUID } from "node:crypto"
import { and, eq, gte, inArray, lte, or } from "drizzle-orm"
import { auth } from "@/lib/auth/server"
import { db } from "@/lib/db"
import { getRentalOverviewForUser } from "@/lib/rental-data"
import { getStoreCatalogItem } from "@/lib/store-items"
import { getItemAvailability, type RentalMessage } from "@/lib/abang"
import { notifications, rentalMessages, rentalRequests, rentalReviews, storeItems, userProfiles } from "@/lib/db/schema"

function isCalendarDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const parsed = new Date(`${value}T00:00:00.000Z`)
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
}

function getObject(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : {}
}

async function getCurrentUser() {
  const { data: session } = await auth.getSession()
  return session?.user ?? null
}

export async function refreshRentalOverview() {
  try {
    const currentUser = await getCurrentUser()
    if (!currentUser) return { success: false as const, error: "Your session expired. Sign in again." }

    const [profile] = await db
      .select({ accountType: userProfiles.accountType })
      .from(userProfiles)
      .where(eq(userProfiles.userId, currentUser.id))
      .limit(1)

    return {
      success: true as const,
      overview: await getRentalOverviewForUser(currentUser.id, {
        createDueNotifications: false,
        includeShopRating: profile?.accountType === "owner",
      }),
    }
  } catch (error) {
    console.error("[v0] Rental overview could not be refreshed", error)
    return { success: false as const, error: "We couldn't load the latest rental updates." }
  }
}

export async function createRentalRequest(input: unknown) {
  try {
    const currentUser = await getCurrentUser()
    if (!currentUser) return { success: false as const, error: "Your session expired. Sign in again to request a dress." }

    const values = getObject(input)
    const itemId = typeof values.itemId === "string" ? values.itemId.trim() : ""
    const startDate = values.startDate
    const endDate = values.endDate
    const catalogEntry = itemId ? await getStoreCatalogItem(itemId) : null
    const item = catalogEntry?.item

  if (!item) return { success: false as const, error: "Choose a valid dress from the catalog." }
  if (!catalogEntry?.isActive) {
    return { success: false as const, error: "This listing is no longer available for new rentals." }
  }
  if (getItemAvailability(item) !== "Available") {
      return { success: false as const, error: "This dress is currently unavailable for rent." }
    }
    if (!isCalendarDate(startDate) || !isCalendarDate(endDate) || endDate < startDate) {
      return { success: false as const, error: "Choose a valid rental date range." }
    }

    const [renterProfile] = await db
      .select({ accountType: userProfiles.accountType })
      .from(userProfiles)
      .where(eq(userProfiles.userId, currentUser.id))
      .limit(1)

    if (renterProfile?.accountType !== "individual") {
      return { success: false as const, error: "Only renter accounts can request a dress." }
    }

    let ownerUserId = catalogEntry.ownerUserId
    if (ownerUserId) {
      const [owner] = await db
        .select({ userId: userProfiles.userId, accountType: userProfiles.accountType, storeName: userProfiles.storeName })
        .from(userProfiles)
        .where(eq(userProfiles.userId, ownerUserId))
        .limit(1)

      if (owner?.accountType !== "owner" || owner.storeName !== item.store) {
        return { success: false as const, error: "This store has not connected an owner account yet." }
      }
    } else {
      const owners = await db
        .select({ userId: userProfiles.userId })
        .from(userProfiles)
        .where(
          and(
            eq(userProfiles.accountType, "owner"),
            eq(userProfiles.storeName, item.store),
          ),
        )
        .limit(2)

      if (owners.length === 0) {
        return { success: false as const, error: "This store has not connected an owner account yet." }
      }
      if (owners.length > 1) {
        return { success: false as const, error: "This store name is linked to more than one owner account." }
      }

      ownerUserId = owners[0].userId
    }

    if (!ownerUserId) {
      return { success: false as const, error: "This store has not connected an owner account yet." }
    }
    if (ownerUserId === currentUser.id) {
      return { success: false as const, error: "You cannot request a dress from your own store." }
    }

    const requestId = randomUUID()
    const customerName = currentUser.name?.trim() || currentUser.email
    const bookingResult = await db.transaction(async (tx) => {
      await tx
        .select({ userId: userProfiles.userId })
        .from(userProfiles)
        .where(eq(userProfiles.userId, ownerUserId))
        .for("update")

      const [storedItem] = await tx
  .select({ inventoryCount: storeItems.inventoryCount, availability: storeItems.availability, isActive: storeItems.isActive })
  .from(storeItems)
  .where(eq(storeItems.id, item.id))
  .for("update")

  if (storedItem && !storedItem.isActive) {
    return { success: false as const, error: "This listing is no longer available for new rentals." } as const
  }

  const inventoryCount = storedItem?.inventoryCount ?? item.inventoryCount
      const availability = storedItem?.availability ?? item.availability
      if (getItemAvailability({ inventoryCount, availability }) !== "Available") {
        return { success: false as const, error: "This dress is currently unavailable for rent." } as const
      }

      const overlappingRequests = await tx
        .select({ id: rentalRequests.id })
        .from(rentalRequests)
        .where(
          and(
            eq(rentalRequests.ownerUserId, ownerUserId),
            eq(rentalRequests.itemId, item.id),
            inArray(rentalRequests.status, ["Pending Approval", "Approved"]),
            lte(rentalRequests.startDate, endDate),
            gte(rentalRequests.endDate, startDate),
          ),
        )

      if (overlappingRequests.length >= inventoryCount) {
        return { success: false as const, error: "All available units are already requested for those dates." } as const
      }

      await tx.insert(rentalRequests).values({
        id: requestId,
        renterUserId: currentUser.id,
        ownerUserId,
        itemId: item.id,
        itemName: item.name,
        storeName: item.store,
        customerName,
        startDate,
        endDate,
      })
      await tx.insert(notifications).values({
        id: `rental-request:${requestId}`,
        userId: ownerUserId,
        type: "rental_request",
        title: "New rental request",
        message: `${customerName} requested ${item.name} from ${startDate} to ${endDate}.`,
        relatedRequestId: requestId,
      })

      return { success: true as const }
    })

    if (!bookingResult.success) return bookingResult

    return {
      success: true as const,
      requestId,
      request: {
        id: requestId,
        itemId: item.id,
        itemName: item.name,
        store: item.store,
        customerName,
        startDate,
        endDate,
        status: "Pending Approval" as const,
        returnedAt: null,
        ownerArchived: false,
        chatArchived: false,
        renterRatingAverage: 0,
        renterRatingCount: 0,
        itemReviewSubmitted: false,
        renterReviewSubmitted: false,
        messages: [],
      },
    }
  } catch (error) {
    console.error("[v0] Rental request could not be created", error)
    return { success: false as const, error: "We couldn't submit your rental request. Please try again." }
  }
}

export async function sendRentalMessage(input: unknown) {
  try {
    const currentUser = await getCurrentUser()
    if (!currentUser) return { success: false as const, error: "Your session expired. Sign in again to send a message." }

    const values = getObject(input)
    const requestId = typeof values.requestId === "string" ? values.requestId.trim() : ""
    const body = typeof values.body === "string" ? values.body.trim() : ""

    if (!requestId || requestId.length > 100) return { success: false as const, error: "Choose a valid rental request." }
    if (!body || body.length > 1_000) return { success: false as const, error: "Messages must be between 1 and 1,000 characters." }

    const [profile] = await db
      .select({ accountType: userProfiles.accountType })
      .from(userProfiles)
      .where(eq(userProfiles.userId, currentUser.id))
      .limit(1)

    if (!profile) return { success: false as const, error: "Complete your account profile before messaging." }

    const senderName = currentUser.name?.trim() || currentUser.email
    const messageResult = await db.transaction(async (tx) => {
      const [request] = await tx
        .select({
          id: rentalRequests.id,
          renterUserId: rentalRequests.renterUserId,
          ownerUserId: rentalRequests.ownerUserId,
          itemName: rentalRequests.itemName,
          status: rentalRequests.status,
        })
        .from(rentalRequests)
        .where(
          and(
            eq(rentalRequests.id, requestId),
            or(
              eq(rentalRequests.renterUserId, currentUser.id),
              eq(rentalRequests.ownerUserId, currentUser.id),
            ),
          ),
        )
        .for("update")

      if (!request) return { success: false as const, error: "Rental request not found." } as const
      if (request.status === "Declined" || request.status === "Completed") {
        return { success: false as const, error: "Messaging is closed for this rental request." } as const
      }

      const senderRole: RentalMessage["sender"] | null =
        profile.accountType === "individual" && request.renterUserId === currentUser.id
          ? "renter"
          : profile.accountType === "owner" && request.ownerUserId === currentUser.id
            ? "owner"
            : null

      if (!senderRole) return { success: false as const, error: "You do not have permission to message this request." } as const

      const messageId = randomUUID()
      const createdAt = new Date()
      await tx.insert(rentalMessages).values({
        id: messageId,
        requestId,
        senderUserId: currentUser.id,
        senderName,
        senderRole,
        body,
        createdAt,
      })

      const recipientUserId = request.renterUserId === currentUser.id
        ? request.ownerUserId
        : request.renterUserId
      await tx.insert(notifications).values({
        id: `message:${messageId}`,
        userId: recipientUserId,
        type: "message",
        title: `New message from ${senderName}`,
        message: `There is a new message about ${request.itemName}.`,
        relatedRequestId: requestId,
      })

      return {
        success: true as const,
        message: {
          id: messageId,
          sender: senderRole,
          senderName,
          text: body,
          sentAt: createdAt.toISOString(),
        },
      }
    })

    return messageResult
  } catch (error) {
    console.error("[v0] Rental message could not be saved", error)
    return { success: false as const, error: "We couldn't send your message. Please try again." }
  }
}

export async function updateRentalRequestStatus(requestIdInput: unknown, decisionInput: unknown) {
  try {
    const currentUser = await getCurrentUser()
    if (!currentUser) return { success: false as const, error: "Your session expired. Sign in again to manage requests." }

    const requestId = typeof requestIdInput === "string" ? requestIdInput.trim() : ""
    const decision = decisionInput === "approve" || decisionInput === "decline" ? decisionInput : null
    if (!requestId || requestId.length > 100 || !decision) {
      return { success: false as const, error: "Choose a valid rental request action." }
    }

    const [profile] = await db
      .select({ accountType: userProfiles.accountType })
      .from(userProfiles)
      .where(eq(userProfiles.userId, currentUser.id))
      .limit(1)

    if (profile?.accountType !== "owner") {
      return { success: false as const, error: "Only store owners can update rental requests." }
    }

    const updateResult = await db.transaction(async (tx) => {
      const [request] = await tx
        .select({
          id: rentalRequests.id,
          renterUserId: rentalRequests.renterUserId,
          itemName: rentalRequests.itemName,
          status: rentalRequests.status,
        })
        .from(rentalRequests)
        .where(
          and(
            eq(rentalRequests.id, requestId),
            eq(rentalRequests.ownerUserId, currentUser.id),
          ),
        )
        .for("update")

      if (!request) return { success: false as const, error: "Rental request not found." } as const
      if (request.status === "Declined" || request.status === "Completed") {
        return { success: false as const, error: "Messaging is closed for this rental request." } as const
      }

      if (decision === "approve") {
        const [message] = await tx
          .select({ id: rentalMessages.id })
          .from(rentalMessages)
          .where(eq(rentalMessages.requestId, requestId))
          .limit(1)

        if (!message) {
          return { success: false as const, error: "Send or receive a message before approving this request." } as const
        }
      }

      await tx
        .update(rentalRequests)
        .set({ status: decision === "approve" ? "Approved" : "Declined" })
        .where(
          and(
            eq(rentalRequests.id, requestId),
            eq(rentalRequests.ownerUserId, currentUser.id),
          ),
        )
      await tx.insert(notifications).values({
        id: `rental-status:${requestId}`,
        userId: request.renterUserId,
        type: "rental_status",
        title: decision === "approve" ? "Rental request approved" : "Rental request declined",
        message: decision === "approve"
          ? `${request.itemName} is approved for your selected dates.`
          : `Your request for ${request.itemName} was declined.`,
        relatedRequestId: requestId,
      })

      return { success: true as const }
    })

    if (!updateResult.success) return updateResult

    return { success: true as const, overview: await getRentalOverviewForUser(currentUser.id) }
  } catch (error) {
    console.error("[v0] Rental request status could not be updated", error)
    return { success: false as const, error: "We couldn't update the rental request. Please try again." }
  }
}

export async function markRentalReturned(requestIdInput: unknown) {
  try {
    const currentUser = await getCurrentUser()
    if (!currentUser) return { success: false as const, error: "Your session expired. Sign in again to record a return." }

    const requestId = typeof requestIdInput === "string" ? requestIdInput.trim() : ""
    if (!requestId || requestId.length > 100) {
      return { success: false as const, error: "Choose a valid rental request." }
    }

    const [ownerProfile] = await db
      .select({ accountType: userProfiles.accountType })
      .from(userProfiles)
      .where(eq(userProfiles.userId, currentUser.id))
      .limit(1)

    if (ownerProfile?.accountType !== "owner") {
      return { success: false as const, error: "Only the store owner can record this return." }
    }

    const returnResult = await db.transaction(async (tx) => {
      const [request] = await tx
        .select({
          id: rentalRequests.id,
          renterUserId: rentalRequests.renterUserId,
          itemName: rentalRequests.itemName,
          status: rentalRequests.status,
        })
        .from(rentalRequests)
        .where(and(eq(rentalRequests.id, requestId), eq(rentalRequests.ownerUserId, currentUser.id)))
        .for("update")

      if (!request) return { success: false as const, error: "Rental request not found." } as const
      if (request.status !== "Approved") {
        return { success: false as const, error: "Only an active rental can be marked as returned." } as const
      }

      await tx
        .update(rentalRequests)
        .set({ status: "Returned", returnedAt: new Date() })
        .where(and(eq(rentalRequests.id, requestId), eq(rentalRequests.ownerUserId, currentUser.id)))
      await tx.insert(notifications).values({
        id: `rental-returned:${requestId}`,
        userId: request.renterUserId,
        type: "rental_status",
        title: "Return recorded",
        message: `${request.itemName} was marked as returned. The shop will confirm its condition next.`,
        relatedRequestId: requestId,
      })

      return { success: true as const }
    })

    if (!returnResult.success) return returnResult

    return { success: true as const, overview: await getRentalOverviewForUser(currentUser.id) }
  } catch (error) {
    console.error("[v0] Rental return could not be recorded", error)
    return { success: false as const, error: "We couldn't record this return. Please try again." }
  }
}

export async function completeRentalRequest(requestIdInput: unknown) {
  try {
    const currentUser = await getCurrentUser()
    if (!currentUser) return { success: false as const, error: "Your session expired. Sign in again to complete a rental." }

    const requestId = typeof requestIdInput === "string" ? requestIdInput.trim() : ""
    if (!requestId || requestId.length > 100) {
      return { success: false as const, error: "Choose a valid rental request." }
    }

    const [ownerProfile] = await db
      .select({ accountType: userProfiles.accountType })
      .from(userProfiles)
      .where(eq(userProfiles.userId, currentUser.id))
      .limit(1)

    if (ownerProfile?.accountType !== "owner") {
      return { success: false as const, error: "Only the store owner can complete this rental." }
    }

    const completionResult = await db.transaction(async (tx) => {
      const [request] = await tx
        .select({
          id: rentalRequests.id,
          renterUserId: rentalRequests.renterUserId,
          itemName: rentalRequests.itemName,
          status: rentalRequests.status,
        })
        .from(rentalRequests)
        .where(and(eq(rentalRequests.id, requestId), eq(rentalRequests.ownerUserId, currentUser.id)))
        .for("update")

      if (!request) return { success: false as const, error: "Rental request not found." } as const
      if (request.status !== "Returned") {
        return { success: false as const, error: "Record the item return before completing this rental." } as const
      }

      await tx
        .update(rentalRequests)
        .set({ status: "Completed", completedAt: new Date() })
        .where(and(eq(rentalRequests.id, requestId), eq(rentalRequests.ownerUserId, currentUser.id)))
      await tx.insert(notifications).values({
        id: `rental-completed:${requestId}`,
        userId: request.renterUserId,
        type: "rental_completed",
        title: "Rental marked complete",
        message: `The return for ${request.itemName} was confirmed. You can now leave feedback for the dress.`,
        relatedRequestId: requestId,
      })

      return { success: true as const }
    })

    if (!completionResult.success) return completionResult

    return { success: true as const, overview: await getRentalOverviewForUser(currentUser.id) }
  } catch (error) {
    console.error("[v0] Rental could not be marked as completed", error)
    return { success: false as const, error: "We couldn't complete this rental. Please try again." }
  }
}

export async function updateOwnerCompletedRentalHistory(requestIdInput: unknown, actionInput: unknown) {
  try {
    const currentUser = await getCurrentUser()
    if (!currentUser) return { success: false as const, error: "Your session expired. Sign in again to update rental history." }

    const requestId = typeof requestIdInput === "string" ? requestIdInput.trim() : ""
    const action = actionInput === "archive" || actionInput === "restore" || actionInput === "delete"
      ? actionInput
      : null
    if (!requestId || requestId.length > 100 || !action) {
      return { success: false as const, error: "Choose a valid completed rental action." }
    }

    const [profile] = await db
      .select({ accountType: userProfiles.accountType })
      .from(userProfiles)
      .where(eq(userProfiles.userId, currentUser.id))
      .limit(1)

    if (profile?.accountType !== "owner") {
      return { success: false as const, error: "Only the shop owner can manage completed rentals." }
    }

    const result = await db.transaction(async (tx) => {
      const [request] = await tx
        .select({
          status: rentalRequests.status,
          ownerArchivedAt: rentalRequests.ownerArchivedAt,
          ownerDeletedAt: rentalRequests.ownerDeletedAt,
        })
        .from(rentalRequests)
        .where(and(eq(rentalRequests.id, requestId), eq(rentalRequests.ownerUserId, currentUser.id)))
        .for("update")

      if (!request) return { success: false as const, error: "Rental not found in your shop history." } as const
      if (request.status !== "Completed") {
        return { success: false as const, error: "Only completed rentals with past customers can be archived or deleted." } as const
      }
      if (request.ownerDeletedAt) {
        return { success: false as const, error: "This rental has already been removed from your history." } as const
      }
      if (action === "restore" && !request.ownerArchivedAt) {
        return { success: false as const, error: "This rental is not archived." } as const
      }

      if (action === "archive") {
        await tx
          .update(rentalRequests)
          .set({ ownerArchivedAt: new Date() })
          .where(and(eq(rentalRequests.id, requestId), eq(rentalRequests.ownerUserId, currentUser.id)))
      } else if (action === "restore") {
        await tx
          .update(rentalRequests)
          .set({ ownerArchivedAt: null })
          .where(and(eq(rentalRequests.id, requestId), eq(rentalRequests.ownerUserId, currentUser.id)))
      } else {
        await tx
          .update(rentalRequests)
          .set({ ownerDeletedAt: new Date() })
          .where(and(eq(rentalRequests.id, requestId), eq(rentalRequests.ownerUserId, currentUser.id)))
      }

      return { success: true as const }
    })

    if (!result.success) return result

    return { success: true as const, overview: await getRentalOverviewForUser(currentUser.id) }
  } catch (error) {
    console.error("[v0] Completed rental history could not be updated", error)
    return { success: false as const, error: "We couldn't update this rental. Please try again." }
  }
}

export async function setRenterChatArchived(requestIdInput: unknown, archivedInput: unknown) {
  try {
    const currentUser = await getCurrentUser()
    if (!currentUser) return { success: false as const, error: "Your session expired. Sign in again to archive this chat." }

    const requestId = typeof requestIdInput === "string" ? requestIdInput.trim() : ""
    if (!requestId || requestId.length > 100 || typeof archivedInput !== "boolean") {
      return { success: false as const, error: "Choose a valid past rental chat." }
    }

    const [profile] = await db
      .select({ accountType: userProfiles.accountType })
      .from(userProfiles)
      .where(eq(userProfiles.userId, currentUser.id))
      .limit(1)

    if (profile?.accountType !== "individual") {
      return { success: false as const, error: "Only the renter can archive this chat." }
    }

    const result = await db.transaction(async (tx) => {
      const [request] = await tx
        .select({ status: rentalRequests.status })
        .from(rentalRequests)
        .where(and(eq(rentalRequests.id, requestId), eq(rentalRequests.renterUserId, currentUser.id)))
        .for("update")

      if (!request) return { success: false as const, error: "Rental chat not found." } as const
      if (request.status !== "Completed") {
        return { success: false as const, error: "Only completed rental chats can be archived." } as const
      }

      await tx
        .update(rentalRequests)
        .set({ renterChatArchivedAt: archivedInput ? new Date() : null })
        .where(and(eq(rentalRequests.id, requestId), eq(rentalRequests.renterUserId, currentUser.id)))

      return { success: true as const }
    })

    if (!result.success) return result

    return { success: true as const, overview: await getRentalOverviewForUser(currentUser.id) }
  } catch (error) {
    console.error("[v0] Renter chat archive could not be updated", error)
    return { success: false as const, error: "We couldn't update this chat. Please try again." }
  }
}

export async function submitRentalReview(input: unknown) {
  try {
    const currentUser = await getCurrentUser()
    if (!currentUser) return { success: false as const, error: "Your session expired. Sign in again to leave a review." }

    const values = getObject(input)
    const requestId = typeof values.requestId === "string" ? values.requestId.trim() : ""
    const rating = values.rating
    const comment = typeof values.comment === "string" ? values.comment.trim() : ""
    if (!requestId || requestId.length > 100) {
      return { success: false as const, error: "Choose a valid rental request." }
    }
    if (typeof rating !== "number" || !Number.isInteger(rating) || rating < 1 || rating > 5) {
      return { success: false as const, error: "Choose a rating from 1 to 5 stars." }
    }
    if (comment.length > 1_000) {
      return { success: false as const, error: "Reviews must be 1,000 characters or fewer." }
    }

    const [profile] = await db
      .select({ accountType: userProfiles.accountType })
      .from(userProfiles)
      .where(eq(userProfiles.userId, currentUser.id))
      .limit(1)
    if (!profile) return { success: false as const, error: "Complete your profile before leaving a review." }

    const reviewResult = await db.transaction(async (tx) => {
      const [request] = await tx
        .select({
          id: rentalRequests.id,
          itemId: rentalRequests.itemId,
          renterUserId: rentalRequests.renterUserId,
          ownerUserId: rentalRequests.ownerUserId,
          status: rentalRequests.status,
        })
        .from(rentalRequests)
        .where(
          and(
            eq(rentalRequests.id, requestId),
            or(eq(rentalRequests.renterUserId, currentUser.id), eq(rentalRequests.ownerUserId, currentUser.id)),
          ),
        )
        .for("update")

      if (!request) return { success: false as const, error: "Rental request not found." } as const
      if (request.status !== "Completed") {
        return { success: false as const, error: "Reviews are available after the rental is completed." } as const
      }

      const reviewType = profile.accountType === "individual" && request.renterUserId === currentUser.id
        ? "item"
        : profile.accountType === "owner" && request.ownerUserId === currentUser.id
          ? "renter"
          : null
      if (!reviewType) {
        return { success: false as const, error: "You do not have permission to review this rental." } as const
      }

      const [savedReview] = await tx
        .insert(rentalReviews)
        .values({
          id: randomUUID(),
          requestId,
          itemId: request.itemId,
          reviewerUserId: currentUser.id,
          reviewerName: currentUser.name?.trim() || currentUser.email,
          targetUserId: reviewType === "renter" ? request.renterUserId : null,
          reviewType,
          rating,
          comment,
        })
        .onConflictDoNothing()
        .returning({ id: rentalReviews.id })

      if (!savedReview) {
        return { success: false as const, error: "You already left a review for this rental." } as const
      }

      return { success: true as const, reviewType, itemId: request.itemId }
    })

    if (!reviewResult.success) return reviewResult

    const [overview, catalogEntry] = await Promise.all([
      getRentalOverviewForUser(currentUser.id),
      reviewResult.reviewType === "item" ? getStoreCatalogItem(reviewResult.itemId) : Promise.resolve(null),
    ])

    return {
      success: true as const,
      overview,
      item: reviewResult.reviewType === "item" ? catalogEntry?.item ?? null : undefined,
    }
  } catch (error) {
    console.error("[v0] Rental review could not be saved", error)
    return { success: false as const, error: "We couldn't save your review. Please try again." }
  }
}

export async function markNotificationRead(notificationIdInput: unknown) {
  try {
    const currentUser = await getCurrentUser()
    if (!currentUser) return { success: false as const, error: "Your session expired. Sign in again to manage notifications." }

    const notificationId = typeof notificationIdInput === "string" ? notificationIdInput.trim() : ""
    if (!notificationId || notificationId.length > 250) {
      return { success: false as const, error: "Choose a valid notification." }
    }

    await db
      .update(notifications)
      .set({ read: true })
      .where(and(eq(notifications.id, notificationId), eq(notifications.userId, currentUser.id)))

    return { success: true as const, overview: await getRentalOverviewForUser(currentUser.id) }
  } catch (error) {
    console.error("[v0] Notification could not be marked read", error)
    return { success: false as const, error: "We couldn't update this notification. Please try again." }
  }
}

export async function markAllNotificationsRead() {
  try {
    const currentUser = await getCurrentUser()
    if (!currentUser) return { success: false as const, error: "Your session expired. Sign in again to manage notifications." }

    await db
      .update(notifications)
      .set({ read: true })
      .where(and(eq(notifications.userId, currentUser.id), eq(notifications.read, false)))

    return { success: true as const, overview: await getRentalOverviewForUser(currentUser.id) }
  } catch (error) {
    console.error("[v0] Notifications could not be marked read", error)
    return { success: false as const, error: "We couldn't update your notifications. Please try again." }
  }
}
