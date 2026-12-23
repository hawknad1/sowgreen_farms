import { Resend } from "resend"
import { SIGNUP_CODE_LIFETIME_MINUTES } from "./tokens"

export function isResendConfigured() {
  return Boolean(process.env.RESEND_API_KEY?.trim())
}

export function createResendClient(): Resend | null {
  const key = process.env.RESEND_API_KEY?.trim()
  return key ? new Resend(key) : null
}

export function getResend(): Resend {
  const client = createResendClient()
  if (!client) throw new Error("RESEND_API_KEY is not configured")
  return client
}

class AccountEmailDeliveryError extends Error {
  constructor(readonly providerCode: string) {
    super("Email provider rejected the message")
  }
}

export function accountEmailProviderCode(error: unknown) {
  return error instanceof AccountEmailDeliveryError ? error.providerCode : undefined
}

async function sendAccountEmail(email: string, subject: string, text: string) {
  const { data, error } = await getResend().emails.send({
    from: process.env.AUTH_EMAIL_FROM?.trim() || "tech@zoroastique.com",
    to: email,
    subject,
    text,
  })
  if (error) throw new AccountEmailDeliveryError(error.name)
  return data?.id
}

export function sendSignupCode(email: string, code: string) {
  return sendAccountEmail(email, "Your Sowgreen signup code",
    `Your Sowgreen signup code is: ${code}\n\nIt expires in ${SIGNUP_CODE_LIFETIME_MINUTES} minutes. If you didn't request it, you can ignore this email.`)
}

export async function sendPasswordResetLink(email: string, token: string) {
  const origin = process.env.NEXT_PUBLIC_BASE_URL?.trim() ||
    (process.env.NODE_ENV === "production" ? "" : "http://localhost:3000")
  const base = new URL(origin)
  if (process.env.NODE_ENV === "production" && base.protocol !== "https:") {
    throw new Error("Authentication emails require an HTTPS base URL")
  }

  const link = new URL("/reset-password", base.origin)
  link.hash = new URLSearchParams({ token }).toString()
  return sendAccountEmail(email, "Reset your Sowgreen password",
    `Reset your Sowgreen password\n\n${link.href}\n\nThis link expires in 30 minutes. If you didn't request it, you can ignore this email.`)
}
