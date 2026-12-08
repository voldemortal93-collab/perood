import "server-only"

const localOrigins = [
  "http://localhost:3000",
  "http://127.0.0.1:3000",
  "http://[::1]:3000",
]

// Keep the preview origin exact; do not trust a wildcard on the shared v0.build domain.
const v0PreviewOrigins = [
  "https://porma-phase-1-backend-strengthening-perood-web-7000302b951462ad.v0.build",
]

function normalizeConfiguredOrigin(value: string | undefined, defaultProtocol = "https:") {
  const candidate = value?.trim()
  if (!candidate) return null

  try {
    const url = new URL(candidate.includes("://") ? candidate : `${defaultProtocol}//${candidate}`)
    if (url.protocol !== "https:" && url.protocol !== "http:") return null
    return url.origin
  } catch {
    return null
  }
}

export function isTrustedAppOrigin(request: Request) {
  const requestOrigin = request.headers.get("origin")
  if (!requestOrigin || requestOrigin === "null") return false

  let normalizedRequestOrigin: string
  try {
    const parsedOrigin = new URL(requestOrigin)
    if (
      (parsedOrigin.protocol !== "https:" && parsedOrigin.protocol !== "http:") ||
      parsedOrigin.origin !== requestOrigin
    ) {
      return false
    }
    normalizedRequestOrigin = parsedOrigin.origin
  } catch {
    return false
  }

  const configuredOrigins = [
    process.env.APP_ORIGIN,
    process.env.NEXT_PUBLIC_APP_URL,
    process.env.VERCEL_URL,
  process.env.VERCEL_PROJECT_PRODUCTION_URL,
  process.env.V0_RUNTIME_URL,
  process.env.V0_DEV_APP_URL,
  process.env.V0_BUILD_URL,
  process.env.V0_SANDBOX_URL,
]
    .map((value) => normalizeConfiguredOrigin(value))
    .filter((value): value is string => value !== null)

  const trustedOrigins = new Set([
    ...localOrigins,
    ...v0PreviewOrigins,
    ...configuredOrigins,
  ])

  return trustedOrigins.has(normalizedRequestOrigin)
}
