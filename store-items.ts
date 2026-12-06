import "server-only"

import { and, asc, desc, eq } from "drizzle-orm"
import { ITEMS, type Availability, type Item, type RentalReview } from "@/lib/abang"
import { db } from "@/lib/db"
import { rentalReviews, storeItems, userProfiles } from "@/lib/db/schema"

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

  const storedById = new Map(rows.map((row) => [row.id, row]))
  const reviewsByItem = new Map<string, RentalReview[]>()
  for (const row of reviewRows) {
    const reviews = reviewsByItem.get(row.itemId) ?? []
    reviews.push(toRentalReview(row))
    reviewsByItem.set(row.itemId, reviews)
  }

  const staticIds = new Set(ITEMS.map((item) => item.id))
  const catalog = ITEMS.flatMap((item) => {
    const stored = storedById.get(item.id)
    const reviews = reviewsByItem.get(item.id) ?? []
    if (stored && !stored.isActive) return []
    return [stored ? toCatalogItem(stored, reviews) : { ...item, reviews }]
  })

  for (const row of rows) {
    if (!staticIds.has(row.id) && row.isActive) {
      catalog.push(toCatalogItem(row, reviewsByItem.get(row.id) ?? []))
    }
  }

  return catalog
}

export async function getStoreCatalogItem(itemId: string) {
  const [row] = await db
    .select({ ...catalogSelection, ownerUserId: storeItems.ownerUserId })
    .from(storeItems)
    .where(eq(storeItems.id, itemId))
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

  if (row) {
    return {
      item: toCatalogItem(row, reviews),
      ownerUserId: row.ownerUserId,
      isActive: row.isActive,
    }
  }

  const fallback = ITEMS.find((item) => item.id === itemId)
  return fallback ? { item: { ...fallback, reviews }, ownerUserId: null, isActive: true } : null
}

export async function canOwnerManageStoreItem(ownerUserId: string, storeName: string, itemId: string) {
  const [ownedItem] = await db
  .select({ storeName: storeItems.storeName, isActive: storeItems.isActive })
  .from(storeItems)
  .where(and(eq(storeItems.id, itemId), eq(storeItems.ownerUserId, ownerUserId)))
  .limit(1)

  if (ownedItem) return ownedItem.storeName === storeName && ownedItem.isActive

  const [existingListing] = await db
    .select({ id: storeItems.id })
    .from(storeItems)
    .where(eq(storeItems.id, itemId))
    .limit(1)

  if (existingListing) return false
  return ITEMS.some((item) => item.id === itemId && item.store === storeName)
}

export async function saveOwnerStoreItemChanges(
  ownerUserId: string,
  storeName: string,
  itemId: string,
  changes: OwnerStoreItemChanges,
) {
  return db.transaction(async (tx) => {
    await tx
      .select({ userId: userProfiles.userId })
      .from(userProfiles)
      .where(eq(userProfiles.userId, ownerUserId))
      .for("update")

  const [ownedItem] = await tx
    .select({ storeName: storeItems.storeName, isActive: storeItems.isActive })
    .from(storeItems)
    .where(and(eq(storeItems.id, itemId), eq(storeItems.ownerUserId, ownerUserId)))
    .for("update")
    .limit(1)

  if (ownedItem) {
    if (ownedItem.storeName !== storeName || !ownedItem.isActive) return false
    } else {
      const [existingListing] = await tx
        .select({ id: storeItems.id })
        .from(storeItems)
        .where(eq(storeItems.id, itemId))
        .limit(1)

      if (existingListing) return false

      const baseItem = ITEMS.find((item) => item.id === itemId && item.store === storeName)
      if (!baseItem) return false

      await tx
        .insert(storeItems)
        .values({
          id: baseItem.id,
          ownerUserId,
          name: baseItem.name,
          description: baseItem.description,
          category: baseItem.category,
          storeName: baseItem.store,
          storeLocation: baseItem.storeLocation,
          storeOwnerName: baseItem.storeOwner,
          imagePathname: baseItem.image,
          videoPathname: null,
          pricePerDay: baseItem.pricePerDay,
          inventoryCount: baseItem.inventoryCount,
          availability: baseItem.availability,
        })
        .onConflictDoNothing()
    }

    const [updatedItem] = await tx
      .update(storeItems)
      .set({ ...changes, updatedAt: new Date() })
      .where(
        and(
    eq(storeItems.id, itemId),
    eq(storeItems.ownerUserId, ownerUserId),
    eq(storeItems.storeName, storeName),
    eq(storeItems.isActive, true),
  ),
      )
      .returning({ id: storeItems.id })

    return Boolean(updatedItem)
  })
}

export async function deactivateOwnerStoreItem(ownerUserId: string, storeName: string, itemId: string) {
  return db.transaction(async (tx) => {
    await tx
      .select({ userId: userProfiles.userId })
      .from(userProfiles)
      .where(eq(userProfiles.userId, ownerUserId))
      .for("update")

    const [ownedItem] = await tx
      .select({ storeName: storeItems.storeName, isActive: storeItems.isActive })
      .from(storeItems)
      .where(and(eq(storeItems.id, itemId), eq(storeItems.ownerUserId, ownerUserId)))
      .for("update")
      .limit(1)

    if (ownedItem) {
      if (ownedItem.storeName !== storeName || !ownedItem.isActive) return false
    } else {
      const [existingListing] = await tx
        .select({ id: storeItems.id })
        .from(storeItems)
        .where(eq(storeItems.id, itemId))
        .limit(1)

      if (existingListing) return false

      const baseItem = ITEMS.find((item) => item.id === itemId && item.store === storeName)
      if (!baseItem) return false

      await tx
        .insert(storeItems)
        .values({
          id: baseItem.id,
          ownerUserId,
          name: baseItem.name,
          description: baseItem.description,
          category: baseItem.category,
          storeName: baseItem.store,
          storeLocation: baseItem.storeLocation,
          storeOwnerName: baseItem.storeOwner,
          imagePathname: baseItem.image,
          videoPathname: null,
          pricePerDay: baseItem.pricePerDay,
          inventoryCount: baseItem.inventoryCount,
          availability: "Unavailable",
          isActive: true,
        })
        .onConflictDoNothing()
    }

    const [removedItem] = await tx
      .update(storeItems)
      .set({ isActive: false, availability: "Unavailable", updatedAt: new Date() })
      .where(
        and(
          eq(storeItems.id, itemId),
          eq(storeItems.ownerUserId, ownerUserId),
          eq(storeItems.storeName, storeName),
          eq(storeItems.isActive, true),
        ),
      )
      .returning({ id: storeItems.id })

    return Boolean(removedItem)
  })
}
