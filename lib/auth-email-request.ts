import { authDatabaseErrorCode, enforceAuthLimit } from "@/lib/api/auth-rate-limit"
import { parseJsonWithSchema } from "@/lib/api/validation"
import { authThrottleEmail, findAuthAccount, normalizeAuthEmail } from "@/lib/auth-account"
import { accountEmailProviderCode, isResendConfigured, sendPasswordResetLink, sendSignupCode } from "@/lib/mail"
import prisma from "@/lib/prismadb"
import { newAuthToken, newSignupCode, SIGNUP_CODE_PREFIX } from "@/lib/tokens"
import { SignupEmailSchema } from "@/lib/validations/auth"
import { after, NextResponse } from "next/server"

const tokenIndexes: Partial<Record<"signup" | "reset", Promise<unknown>>> = {}

function ensureTokenExpiryIndex(purpose: "signup" | "reset") {
  return tokenIndexes[purpose] ??= prisma.$runCommandRaw({
    createIndexes: purpose === "signup" ? "VerificationToken" : "PasswordResetToken",
    indexes: [{ key: { expires: 1 }, expireAfterSeconds: 0, name: "expires_ttl" }],
  }).catch((error) => {
    delete tokenIndexes[purpose]
    console.warn("Account token cleanup index unavailable", { purpose, code: authDatabaseErrorCode(error) })
  })
}

export async function requestAccountEmail(request: Request, purpose: "signup" | "reset") {
  const parsed = await parseJsonWithSchema(request, SignupEmailSchema)
  if (!parsed.ok) return parsed.response
  if (!isResendConfigured()) {
    return NextResponse.json({ error: "Email service is temporarily unavailable" }, { status: 503 })
  }

  const email = normalizeAuthEmail(parsed.data.email)
  let allowed
  try {
    allowed = await enforceAuthLimit(`email-${purpose}`, authThrottleEmail(email), 1, 5 * 60_000)
  } catch (error) {
    console.warn("Account email limiter unavailable", { purpose, code: authDatabaseErrorCode(error) })
    return NextResponse.json({ error: "Email service is temporarily unavailable" }, { status: 503 })
  }

  if (allowed.success) {
    try {
      after(async () => {
        try {
          let messageId: string | undefined
          if (purpose === "signup") {
            const existing = await prisma.user.findFirst({
              where: { email: { equals: email, mode: "insensitive" } }, select: { id: true },
            })
            if (existing) return
            await ensureTokenExpiryIndex(purpose)
            const identifier = `${SIGNUP_CODE_PREFIX}${email}`
            const { code, digest, expires } = newSignupCode(identifier)
            await prisma.verificationToken.deleteMany({ where: { identifier, expires: { lte: new Date() } } })
            await prisma.verificationToken.create({
              data: { identifier, token: digest, expires }, select: { id: true },
            })
            messageId = await sendSignupCode(email, code)
          } else {
            const user = await findAuthAccount(parsed.data.email)
            if (!user?.email || !user.hashedPassword) return
            await ensureTokenExpiryIndex(purpose)
            const { token, digest, expires } = newAuthToken()
            await prisma.passwordResetToken.deleteMany({ where: { email: user.email, expires: { lte: new Date() } } })
            await prisma.passwordResetToken.create({ data: { email: user.email, token: digest, expires } })
            messageId = await sendPasswordResetLink(user.email, token)
          }
          if (messageId) console.info("Account email accepted by provider", { purpose, messageId })
        } catch (error) {
          console.warn("Account email could not be sent", {
            purpose,
            databaseCode: authDatabaseErrorCode(error),
            providerCode: accountEmailProviderCode(error),
          })
        }
      })
    } catch {
      console.warn("Account email scheduling unavailable", { purpose })
      return NextResponse.json({ error: "Email service is temporarily unavailable" }, { status: 503 })
    }
  }

  if (purpose === "signup" && !allowed.success) {
    const minutes = Math.max(1, Math.ceil((allowed.reset - Date.now()) / 60_000))
    return NextResponse.json({
      message: `Use the code from your previous request or request another in ${minutes} minute${minutes === 1 ? "" : "s"}.`,
    }, { status: 202 })
  }

  const message = purpose === "signup"
    ? "If this email can be registered, we’ll send a six-digit code."
    : "If a password account exists for this email, we’ll send reset instructions."
  return NextResponse.json({ message }, { status: 202 })
}
