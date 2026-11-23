import { NextResponse } from "next/server"
import prisma from "@/lib/prismadb"
import { generatePasswordResetToken } from "@/lib/tokens"
import { isResendConfigured, sendPasswordResetEmail } from "@/lib/mail"
import { z } from "zod"

const ForgotBodySchema = z.object({
  email: z.string().email("Invalid email"),
})

const GENERIC_SUCCESS = {
  message:
    "If an account exists for this email, you will receive password reset instructions shortly.",
}

/** Pad responses to reduce timing-based email enumeration. */
const MIN_FORGOT_PASSWORD_MS = 450

async function sleep(ms: number) {
  await new Promise((resolve) => setTimeout(resolve, ms))
}

export async function POST(request: Request) {
  let json: unknown
  try {
    json = await request.json()
  } catch {
    return NextResponse.json({ message: "Invalid JSON body" }, { status: 400 })
  }

  const parsed = ForgotBodySchema.safeParse(json)
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.flatten().fieldErrors.email?.[0] ?? "Invalid input" },
      { status: 400 }
    )
  }

  const { email } = parsed.data

  if (!isResendConfigured()) {
    return NextResponse.json(
      { message: "Email service is temporarily unavailable. Please try again later." },
      { status: 503 }
    )
  }

  const startedAt = Date.now()

  try {
    const user = await prisma.user.findUnique({
      where: { email },
    })

    if (!user) {
      const elapsed = Date.now() - startedAt
      if (elapsed < MIN_FORGOT_PASSWORD_MS) {
        await sleep(MIN_FORGOT_PASSWORD_MS - elapsed)
      }
      return NextResponse.json(GENERIC_SUCCESS, { status: 200 })
    }

    const { token } = await generatePasswordResetToken(email)
    await sendPasswordResetEmail(email, token)

    const elapsed = Date.now() - startedAt
    if (elapsed < MIN_FORGOT_PASSWORD_MS) {
      await sleep(MIN_FORGOT_PASSWORD_MS - elapsed)
    }

    return NextResponse.json(GENERIC_SUCCESS, { status: 200 })
  } catch (error) {
    console.error("Forgot password error:", error)
    const elapsed = Date.now() - startedAt
    if (elapsed < MIN_FORGOT_PASSWORD_MS) {
      await sleep(MIN_FORGOT_PASSWORD_MS - elapsed)
    }
    return NextResponse.json(
      { message: "Something went wrong" },
      { status: 500 }
    )
  }
}
