import { get } from "@vercel/blob"
import { eq } from "drizzle-orm"
import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth/server"
import { db } from "@/lib/db"
import { storeItems } from "@/lib/db/schema"

export const dynamic = "force-dynamic"

export async function GET(request: NextRequest) {
  try {
    const { data: session } = await auth.getSession()
    if (!session?.user) {
      return NextResponse.json({ error: "Sign in to view this dress photo." }, { status: 401 })
    }

    const pathname = request.nextUrl.searchParams.get("pathname")
    if (!pathname || pathname.length > 2_048) {
      return NextResponse.json({ error: "Choose a valid dress photo." }, { status: 400 })
    }

    const [storedImage] = await db
      .select({ id: storeItems.id })
      .from(storeItems)
      .where(eq(storeItems.imagePathname, pathname))
      .limit(1)

    if (!storedImage) return new NextResponse("Not found", { status: 404 })

    const result = await get(pathname, {
      access: "private",
      ifNoneMatch: request.headers.get("if-none-match") ?? undefined,
    })

    if (!result) return new NextResponse("Not found", { status: 404 })

    if (result.statusCode === 304) {
      return new NextResponse(null, {
        status: 304,
        headers: {
          ETag: result.blob.etag,
          "Cache-Control": "private, no-cache",
        },
      })
    }

    return new NextResponse(result.stream, {
      headers: {
        "Content-Type": result.blob.contentType,
        ETag: result.blob.etag,
        "Cache-Control": "private, no-cache",
        "X-Content-Type-Options": "nosniff",
      },
    })
  } catch (error) {
    console.error("[v0] Dress photo could not be delivered", error)
    return NextResponse.json({ error: "We couldn't load this dress photo." }, { status: 500 })
  }
}
