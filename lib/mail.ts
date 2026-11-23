import { Resend } from "resend"

function readResendApiKey(): string | undefined {
  const key = process.env.RESEND_API_KEY?.trim()
  return key || undefined
}

/** True when Resend can be used (non-empty API key). */
export function isResendConfigured(): boolean {
  return Boolean(readResendApiKey())
}

/**
 * Builds a client from a single env read. Prefer this over isResendConfigured + getResend()
 * to avoid relying on two separate reads in one handler.
 */
export function createResendClient(): Resend | null {
  const key = readResendApiKey()
  return key ? new Resend(key) : null
}

export function getResend(): Resend {
  const client = createResendClient()
  if (!client) {
    throw new Error("RESEND_API_KEY is not configured")
  }
  return client
}

const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000"

export const sendPasswordResetEmail = async (email: string, token: string) => {
  const resetLink = `${baseUrl}/reset-password?token=${token}`

  try {
    await getResend().emails.send({
      from: "tech@zoroastique.com",
      to: email,
      subject: "Reset your password",
      html: `
        <p>You requested a password reset. Click the link below to set a new password:</p>
        <a href="${resetLink}">Reset Password</a>
        <p>This link will expire in 2 hours.</p>
        <p>If you didn't request this, please ignore this email.</p>
      `,
    })
  } catch (error) {
    console.error("Error sending email:", error)
    throw error
  }
}
