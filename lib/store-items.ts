import "server-only"

import { and, asc, desc, eq, inArray } from "drizzle-orm"
import { type Availability, type Item, type RentalReview } from "@/lib/abang"
import { db } from "@/lib/db"
import { maximumConcurrentRentals } from "@/lib/rental-availability"
import { rentalRequests, rentalReviews, storeItems, userProfiles } from "@/lib/db/schema"

export type OwnerStoreItemChanges = Partial<Pick<Item, "pricePerDay" | "availability" | "inventoryCount" | "description">> & {
  imagePathname?: string
}

type CatalogRow = {
  id: string
  name: string
  description: string
  category: string
  storeName: string
  storeLocation: string
  storeOwnerName: string
  imagePathname: string
  pricePerDay: number
  inventoryCount: number
  availability: Availability
  isActive: boolean
}

function getCatalogImageSrc(pathname: string) {
  if (pathname.startsWith("/") || /^https?:\/\//i.test(pathname)) return pathname
  return `/api/store-items/image?pathname=${encodeURIComponent(pathname)}`
}

function toRentalReview(row: {
  id: string
  requestId: string
  itemId: string
  reviewType: RentalReview["reviewType"]
  reviewerName: string
  rating: number
  comment: string
  createdAt: Date
}): RentalReview {
  return { ...row, createdAt: row.createdAt.toISOString() }
}

function toCatalogItem(row: CatalogRow, reviews: RentalReview[]): Item {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    category: row.category,
    store: row.storeName,
    storeOwner: row.storeOwnerName,
    storeLocation: row.storeLocation,
    inventoryCount: row.inventoryCount,
    availability: row.availability,
    image: getCatalogImageSrc(row.imagePathname),
    pricePerDay: row.pricePerDay,
    reviews,
  }
}

const catalogSelection = {
  id: storeItems.id,
  name: storeItems.name,
  description: storeItems.description,
  category: storeItems.category,
  storeName: storeItems.storeName,
  storeLocation: storeItems.storeLocation,
  storeOwnerName: storeItems.storeOwnerName,
  imagePathname: storeItems.imagePathname,
  pricePerDay: storeItems.pricePerDay,
  inventoryCount: storeItems.inventoryCount,
  availability: storeItems.availability,
  isActive: storeItems.isActive,
}

export async function getStoreCatalog(): Promise<Item[]> {
  const [rows, reviewRows] = await Promise.all([
    db
      .select(catalogSelection)
      .from(storeItems)
      .innerJoin(
        userProfiles,
        and(
          eq(storeItems.ownerUserId, userProfiles.userId),
          eq(userProfiles.accountType, "owner"),
          eq(storeItems.storeName, userProfiles.storeName),
        ),
      )
      .where(eq(storeItems.isActive, true))
      .orderBy(asc(storeItems.createdAt)),
    db
      .select({
        id: rentalReviews.id,
        requestId: rentalReviews.requestId,
        itemId: rentalReviews.itemId,
        reviewType: rentalReviews.reviewType,
        reviewerName: rentalReviews.reviewerName,
        rating: rentalReviews.rating,
        comment: rentalReviews.comment,
        createdAt: rentalReviews.createdAt,
      })
      .from(rentalReviews)
      .where(eq(rentalReviews.reviewType, "item"))
      .orderBy(desc(rentalReviews.createdAt)),
  ])

  const reviewsByItem = new Map<string, RentalReview[]>()
  for (const row of reviewRows) {
    const reviews = reviewsByItem.get(row.itemId) ?? []
    reviews.push(toRentalReview(row))
    reviewsByItem.set(row.itemId, reviews)
  }

  return rows.map((row) => toCatalogItem(row, reviewsByItem.get(row.id) ?? []))
}

export async function getStoreCatalogItem(itemId: string) {
  const [row] = await db
    .select({ ...catalogSelection, ownerUserId: storeItems.ownerUserId })
    .from(storeItems)
    .innerJoin(
      userProfiles,
      and(
        eq(storeItems.ownerUserId, userProfiles.userId),
        eq(userProfiles.accountType, "owner"),
        eq(storeItems.storeName, userProfiles.storeName),
      ),
    )
    .where(and(eq(storeItems.id, itemId), eq(storeItems.isActive, true)))
    .limit(1)

  const reviewRows = await db
    .select({
      id: rentalReviews.id,
      requestId: rentalReviews.requestId,
      itemId: rentalReviews.itemId,
      reviewType: rentalReviews.reviewType,
      reviewerName: rentalReviews.reviewerName,
      rating: rentalReviews.rating,
      comment: rentalReviews.comment,
      createdAt: rentalReviews.createdAt,
    })
    .from(rentalReviews)
    .where(and(eq(rentalReviews.itemId, itemId), eq(rentalReviews.reviewType, "item")))
    .orderBy(desc(rentalReviews.createdAt))
  const reviews = reviewRows.map(toRentalReview)

  if (!row) return null

  return {
    item: toCatalogItem(row, reviews),
    ownerUserId: row.ownerUserId,
    isActive: row.isActive,
  }
}

export async function canOwnerManageStoreItem(ownerUserId: string, storeName: string, itemId: string) {
  const [ownedItem] = await db
    .select({ storeName: storeItems.storeName, isActive: storeItems.isActive })
    .from(storeItems)
    .where(and(eq(storeItems.id, itemId), eq(storeItems.ownerUserId, ownerUserId)))
    .limit(1)

  return Boolean(ownedItem && ownedItem.storeName === storeName && ownedItem.isActive)
}

export async function saveOwnerStoreItemChanges(
  ownerUserId: string,
  storeName: string,
  itemId: string,
  changes: OwnerStoreItemChanges,
) {
  return db.transaction(async (tx) => {
    const [profile] = await tx
      .select({ accountType: userProfiles.accountType, storeName: userProfiles.storeName })
      .from(userProfiles)
      .where(eq(userProfiles.userId, ownerUserId))
      .for("update")
      .limit(1)

    if (profile?.accountType !== "owner" || profile.storeName !== storeName) return false

    const [ownedItem] = await tx
      .select({
        storeName: storeItems.storeName,
        isActive: storeItems.isActive,
        inventoryCount: storeItems.inventoryCount,
      })
      .from(storeItems)
      .where(and(eq(storeItems.id, itemId), eq(storeItems.ownerUserId, ownerUserId)))
      .for("update")
      .limit(1)

    if (!ownedItem || ownedItem.storeName !== storeName || !ownedItem.isActive) return false

    if (typeof changes.inventoryCount === "number") {
      const commitments = await tx
        .select({ startDate: rentalRequests.startDate, endDate: rentalRequests.endDate })
        .from(rentalRequests)
        .where(and(
          eq(rentalRequests.itemId, itemId),
          inArray(rentalRequests.status, ["Pending Approval", "Approved"]),
        ))
      if (maximumConcurrentRentals(commitments) > changes.inventoryCount) return false
    }

    const [updatedItem] = await tx
      .update(storeItems)
      .set({ ...changes, updatedAt: new Date() })
      .where(and(
        eq(storeItems.id, itemId),
        eq(storeItems.ownerUserId, ownerUserId),
        eq(storeItems.storeName, storeName),
        eq(storeItems.isActive, true),
      ))
      .returning({ id: storeItems.id })

    return Boolean(updatedItem)
  })
}

export async function deactivateOwnerStoreItem(ownerUserId: string, storeName: string, itemId: string) {
  return db.transaction(async (tx) => {
    const [profile] = await tx
      .select({ accountType: userProfiles.accountType, storeName: userProfiles.storeName })
      .from(userProfiles)
      .where(eq(userProfiles.userId, ownerUserId))
      .for("update")
      .limit(1)

    if (profile?.accountType !== "owner" || profile.storeName !== storeName) return false

    const [ownedItem] = await tx
      .select({ storeName: storeItems.storeName, isActive: storeItems.isActive })
      .from(storeItems)
      .where(and(eq(storeItems.id, itemId), eq(storeItems.ownerUserId, ownerUserId)))
      .for("update")
      .limit(1)

    if (!ownedItem || ownedItem.storeName !== storeName || !ownedItem.isActive) return false

    const [removedItem] = await tx
      .update(storeItems)
      .set({ isActive: false, availability: "Unavailable", updatedAt: new Date() })
      .where(and(
        eq(storeItems.id, itemId),
        eq(storeItems.ownerUserId, ownerUserId),
        eq(storeItems.storeName, storeName),
        eq(storeItems.isActive, true),
      ))
      .returning({ id: storeItems.id })

    return Boolean(removedItem)
  })
}
