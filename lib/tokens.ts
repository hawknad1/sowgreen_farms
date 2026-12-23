import { createHash, createHmac, randomBytes, randomInt } from "node:crypto"

export function authTokenDigest(token: string) {
  return createHash("sha256").update(token).digest("hex")
}

export function newAuthToken() {
  const token = randomBytes(32).toString("hex")
  return { token, digest: authTokenDigest(token), expires: new Date(Date.now() + 30 * 60_000) }
}

export const SIGNUP_TOKEN_PREFIX = "signup:"
export const SIGNUP_CODE_PREFIX = "signup-code:"
export const SIGNUP_CODE_LIFETIME_MINUTES = 10

export function signupCodeDigest(identifier: string, code: string) {
  const secret = process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET
  if (!secret) throw new Error("Auth secret is missing")
  return createHmac("sha256", secret).update(identifier).update("\0").update(code).digest("hex")
}

export function newSignupCode(identifier: string) {
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0")
  return {
    code,
    digest: signupCodeDigest(identifier, code),
    expires: new Date(Date.now() + SIGNUP_CODE_LIFETIME_MINUTES * 60_000),
  }
}
