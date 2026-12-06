"use server"

import { and, eq } from "drizzle-orm"
import { auth } from "@/lib/auth/server"
import { db } from "@/lib/db"
import { userProfiles } from "@/lib/db/schema"
import type { AccountProfileInput } from "@/lib/abang"

const fieldLimits = {
  phone: 40,
  address: 500,
  storeName: 160,
  storeAddress: 300,
  storeDescription: 1_000,
} as const

export async function saveUserProfile(input: AccountProfileInput) {
  const { data: session } = await auth.getSession()

  if (!session?.user) {
    return { error: "We couldn't verify your sign-in. Please sign in again to finish setting up your account." }
  }

  if (!input || (input.accountType !== "individual" && input.accountType !== "owner")) {
    return { error: "Choose a valid account type." }
  }

  const phone = typeof input.phone === "string" ? input.phone.trim() : ""
  const address = typeof input.address === "string" ? input.address.trim() : ""
  const storeName = typeof input.storeName === "string" ? input.storeName.trim() : ""
  const storeAddress = typeof input.storeAddress === "string" ? input.storeAddress.trim() : ""
  const storeDescription = typeof input.storeDescription === "string" ? input.storeDescription.trim() : ""

  if (!phone || phone.length > fieldLimits.phone) {
    return { error: "Enter a phone number with 40 characters or fewer." }
  }
  if (address.length > fieldLimits.address) {
    return { error: "Keep the address under 500 characters." }
  }
  if (
    input.accountType === "owner" &&
    (!storeName || storeName.length > fieldLimits.storeName ||
      !storeAddress || storeAddress.length > fieldLimits.storeAddress ||
      !storeDescription || storeDescription.length > fieldLimits.storeDescription)
  ) {
    return { error: "Add a store name, address, and description to continue." }
  }

  try {
    await db.insert(userProfiles).values({
      userId: session.user.id,
      accountType: input.accountType,
      phone,
      address: address || null,
      storeName: input.accountType === "owner" ? storeName : null,
      storeAddress: input.accountType === "owner" ? storeAddress : null,
      storeDescription: input.accountType === "owner" ? storeDescription : null,
    }).onConflictDoNothing()

    return { success: true as const }
  } catch (error) {
    console.error("[v0] Account profile persistence failed", error)
    return { error: "We couldn't save your profile. Please try again." }
  }
}

export async function updateOwnerShopDescription(input: unknown) {
  const { data: session } = await auth.getSession()
  if (!session?.user) {
    return { success: false as const, error: "Your session expired. Sign in again to update your shop." }
  }

  const storeDescription = typeof input === "string" ? input.trim() : ""
  if (storeDescription.length < 10 || storeDescription.length > fieldLimits.storeDescription) {
    return { success: false as const, error: "Keep the shop description between 10 and 1,000 characters." }
  }

  try {
    const [profile] = await db
      .update(userProfiles)
      .set({ storeDescription, updatedAt: new Date() })
      .where(and(eq(userProfiles.userId, session.user.id), eq(userProfiles.accountType, "owner")))
      .returning({ storeDescription: userProfiles.storeDescription })

    if (!profile) {
      return { success: false as const, error: "Only shop owners can update a shop description." }
    }

    return { success: true as const, storeDescription: profile.storeDescription ?? storeDescription }
  } catch (error) {
    console.error("[v0] Shop description update failed", error)
    return { success: false as const, error: "We couldn't update your shop description. Please try again." }
  }
}
