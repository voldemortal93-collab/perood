import { createHmac } from "node:crypto"
import { createNeonAuth } from "@neondatabase/auth/next/server"

const baseUrl = process.env.NEON_AUTH_BASE_URL
const configuredCookieSecret = process.env.NEON_AUTH_COOKIE_SECRET?.trim()
const databaseUrl = process.env.DATABASE_URL

// Keep cookies stable across instances while deriving a separate key from the database credential.
const cookieSecret =
  configuredCookieSecret && configuredCookieSecret.length >= 32
    ? configuredCookieSecret
    : databaseUrl
      ? createHmac("sha256", databaseUrl).update("neon-auth-cookie-secret-v1").digest("base64url")
      : undefined

const client = baseUrl && cookieSecret && databaseUrl
  ? createNeonAuth({
      baseUrl,
      cookies: {
        secret: cookieSecret,
        ...(process.env.NODE_ENV === "development" ? { sameSite: "none" as const } : {}),
      },
    })
  : null

export const auth = {
  async getSession() {
    return client ? client.getSession() : { data: null, error: null }
  },
}

export const authHandlers = client?.handler()
