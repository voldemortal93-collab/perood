import { authHandlers } from "@/lib/auth/server"

type Handler = NonNullable<typeof authHandlers>["POST"]
type RouteContext = Parameters<Handler>[1]

// The v0 preview is served from a proxy origin that Neon Auth does not trust,
// so in development present the trusted local origin upstream instead.
const DEV_ORIGIN = `http://localhost:${process.env.PORT ?? 3000}`

async function withTrustedDevOrigin(request: Request) {
  if (process.env.NODE_ENV !== "development") return request

  const headers = new Headers(request.headers)
  headers.set("origin", DEV_ORIGIN)
  headers.delete("referer")

  const hasBody = request.method !== "GET" && request.method !== "HEAD"
  return new Request(request.url, {
    method: request.method,
    headers,
    body: hasBody ? await request.arrayBuffer() : undefined,
  })
}

function wrap(handler: Handler | undefined) {
  return async (request: Request, context: RouteContext) => {
    if (!handler) {
      return Response.json({ message: "Sign-in is unavailable until Neon Auth is configured." }, { status: 503, headers: { "Cache-Control": "no-store" } })
    }
    return handler((await withTrustedDevOrigin(request)) as Parameters<Handler>[0], context)
  }
}

export const GET = wrap(authHandlers?.GET)
export const POST = wrap(authHandlers?.POST)
export const PUT = wrap(authHandlers?.PUT)
export const DELETE = wrap(authHandlers?.DELETE)
export const PATCH = wrap(authHandlers?.PATCH)
