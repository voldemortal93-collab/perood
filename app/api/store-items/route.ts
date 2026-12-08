import { randomUUID } from "node:crypto"
import { del, put } from "@vercel/blob"
import { eq } from "drizzle-orm"
import { NextResponse, type NextRequest } from "next/server"
import { auth } from "@/lib/auth/server"
import { db } from "@/lib/db"
import { storeItems, userProfiles } from "@/lib/db/schema"
import { isTrustedAppOrigin } from "@/lib/auth-origin"
import type { Item } from "@/lib/abang"

const MAX_IMAGE_BYTES = 4 * 1024 * 1024
const IMAGE_EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
}

function readText(formData: FormData, key: string, maximumLength: number) {
  const value = formData.get(key)
  if (typeof value !== "string") return ""
  const normalized = value.trim()
  return normalized.length <= maximumLength ? normalized : ""
}

function errorResponse(message: string, status: number) {
  return NextResponse.json({ error: message }, { status })
}

export async function POST(request: NextRequest) {
  let uploadedPathname: string | null = null

  try {
    const { data: session } = await auth.getSession()
    if (!session?.user) return errorResponse("Sign in to add a dress to your shop.", 401)
    if (!isTrustedAppOrigin(request)) {
      return errorResponse("This request did not come from the app.", 403)
    }

    const [profile] = await db
      .select({ accountType: userProfiles.accountType, storeName: userProfiles.storeName, storeAddress: userProfiles.storeAddress })
      .from(userProfiles)
      .where(eq(userProfiles.userId, session.user.id))
      .limit(1)

    if (profile?.accountType !== "owner" || !profile.storeName) {
      return errorResponse("Only shop owners can add listings.", 403)
    }

    const formData = await request.formData()
    const name = readText(formData, "name", 100)
    const description = readText(formData, "description", 1_200)
    const category = readText(formData, "category", 60)
    const pricePerDayValue = readText(formData, "pricePerDay", 16)
    const inventoryCountValue = readText(formData, "inventoryCount", 8)
    const pricePerDay = Number(pricePerDayValue)
    const inventoryCount = Number(inventoryCountValue)
    const file = formData.get("file")

    if (name.length < 2 || description.length < 10 || category.length < 2) {
      return errorResponse("Enter a dress name, type, and description before adding the listing.", 400)
    }
    if (!Number.isInteger(pricePerDay) || pricePerDay < 50 || pricePerDay > 1_000_000) {
      return errorResponse("Set a whole-number daily rate between PHP 50 and PHP 1,000,000.", 400)
    }
    if (!Number.isInteger(inventoryCount) || inventoryCount < 1 || inventoryCount > 1_000) {
      return errorResponse("Add between 1 and 1,000 available units.", 400)
    }
    if (!(file instanceof File) || !IMAGE_EXTENSIONS[file.type] || file.size === 0 || file.size > MAX_IMAGE_BYTES) {
      return errorResponse("Choose a JPEG, PNG, WebP, or AVIF product photo up to 4 MB.", 400)
    }

    const itemId = randomUUID()
    const image = await put(`store-items/${itemId}.${IMAGE_EXTENSIONS[file.type]}`, file, {
      access: "private",
      addRandomSuffix: false,
      contentType: file.type,
    })
    uploadedPathname = image.pathname

    await db.insert(storeItems).values({
      id: itemId,
      ownerUserId: session.user.id,
      name,
      description,
      category,
      storeName: profile.storeName,
      storeLocation: profile.storeAddress?.trim() || "Manila",
      storeOwnerName: session.user.name?.trim() || "Shop owner",
      imagePathname: image.pathname,
      videoPathname: null,
      pricePerDay,
      inventoryCount,
      availability: "Available",
      isActive: true,
    })

    const item: Item = {
      id: itemId,
      name,
      description,
      category,
      store: profile.storeName,
      storeOwner: session.user.name?.trim() || "Shop owner",
      storeLocation: profile.storeAddress?.trim() || "Manila",
      inventoryCount,
      availability: "Available",
      image: `/api/store-items/image?pathname=${encodeURIComponent(image.pathname)}`,
      pricePerDay,
      reviews: [],
    }

    return NextResponse.json({ item }, { status: 201 })
  } catch (error) {
    if (uploadedPathname) {
      try {
        await del(uploadedPathname)
      } catch (cleanupError) {
        console.error("[v0] Failed to clean up an unlinked listing photo", cleanupError)
      }
    }
    console.error("[v0] Owner listing creation failed", error)
    return errorResponse("We couldn't add this dress. Please try again.", 500)
  }
}
