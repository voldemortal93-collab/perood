import { randomUUID } from "node:crypto"
import { del, put } from "@vercel/blob"
import { eq } from "drizzle-orm"
import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth/server"
import { db } from "@/lib/db"
import { userProfiles } from "@/lib/db/schema"
import { isTrustedAppOrigin } from "@/lib/auth-origin"
import { canOwnerManageStoreItem, saveOwnerStoreItemChanges } from "@/lib/store-items"

const MAX_IMAGE_SIZE = 4 * 1024 * 1024
const imageExtensions: Record<string, string> = {
  "image/avif": "avif",
  "image/gif": "gif",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
}

export async function POST(request: NextRequest) {
  let uploadedPathname: string | null = null

  try {
    const { data: session } = await auth.getSession()
    if (!session?.user) {
      return NextResponse.json({ error: "Sign in again to update a dress photo." }, { status: 401 })
    }
    if (!isTrustedAppOrigin(request)) {
      return NextResponse.json({ error: "This request did not come from the app." }, { status: 403 })
    }

    const formData = await request.formData()
    const itemIdValue = formData.get("itemId")
    const file = formData.get("file")
    const itemId = typeof itemIdValue === "string" ? itemIdValue.trim() : ""

    if (!itemId || itemId.length > 120) {
      return NextResponse.json({ error: "Choose a valid dress to update." }, { status: 400 })
    }
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Choose an image file to upload." }, { status: 400 })
    }
    if (!imageExtensions[file.type] || file.size <= 0 || file.size > MAX_IMAGE_SIZE) {
      return NextResponse.json({ error: "Use a JPG, PNG, WebP, AVIF, or GIF image up to 4 MB." }, { status: 400 })
    }

    const [profile] = await db
      .select({ accountType: userProfiles.accountType, storeName: userProfiles.storeName })
      .from(userProfiles)
      .where(eq(userProfiles.userId, session.user.id))
      .limit(1)

    if (profile?.accountType !== "owner" || !profile.storeName) {
      return NextResponse.json({ error: "Only store owners can manage dress photos." }, { status: 403 })
    }

    const canManage = await canOwnerManageStoreItem(session.user.id, profile.storeName, itemId)
    if (!canManage) {
      return NextResponse.json({ error: "This dress is not assigned to your store." }, { status: 404 })
    }

    const pathname = `store-items/${randomUUID()}.${imageExtensions[file.type]}`
    const blob = await put(pathname, file, {
      access: "private",
      addRandomSuffix: false,
      contentType: file.type,
    })
    uploadedPathname = blob.pathname

    const saved = await saveOwnerStoreItemChanges(session.user.id, profile.storeName, itemId, {
      imagePathname: blob.pathname,
    })

    if (!saved) {
      await del(uploadedPathname)
      uploadedPathname = null
      return NextResponse.json({ error: "This dress is not assigned to your store." }, { status: 404 })
    }

    uploadedPathname = null
    return NextResponse.json({
      imageUrl: `/api/store-items/image?pathname=${encodeURIComponent(blob.pathname)}`,
    })
  } catch (error) {
    if (uploadedPathname) {
      try {
        await del(uploadedPathname)
      } catch (cleanupError) {
        console.error("[v0] Failed to clean up an unlinked dress photo", cleanupError)
      }
    }
    console.error("[v0] Owner dress photo upload failed", error)
    return NextResponse.json({ error: "We couldn't upload this photo. Please try again." }, { status: 500 })
  }
}
