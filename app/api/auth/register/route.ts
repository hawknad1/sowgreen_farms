import { requestAccountEmail } from "@/lib/auth-email-request"
import { authClientIdentity, authDatabaseErrorCode, enforceAuthLimit } from "@/lib/api/auth-rate-limit"
import { parseJsonWithSchema } from "@/lib/api/validation"
import { authThrottleEmail } from "@/lib/auth-account"
import prisma from "@/lib/prismadb"
import { DirectSignupSchema } from "@/lib/validations/auth"
import { Prisma } from "@prisma/client"
import { hash } from "bcryptjs"
import { NextResponse } from "next/server"

function signupResult() {
  // Give existing password and Google accounts the same response.
  return NextResponse.json({ message: "Continue to sign in. If you already have an account, use your original sign-in method." })
}

function throttled(reset: number) {
  const seconds = Math.max(1, Math.ceil((reset - Date.now()) / 1000))
  return NextResponse.json({ error: "Too many signup attempts. Please try again later." }, {
    status: 429, headers: { "Retry-After": String(seconds) },
  })
}

export async function POST(request: Request) {
  if (process.env.NEXT_PUBLIC_SIGNUP_EMAIL_VERIFICATION === "true") {
    return requestAccountEmail(request, "signup")
  }

  const parsed = await parseJsonWithSchema(request, DirectSignupSchema)
  if (!parsed.ok) return parsed.response
  const { email, name, password } = parsed.data
  try {
    const ip = authClientIdentity(request)
    // The proxy also caps all requests, including malformed submissions.
    if (ip !== "unknown-ip") {
      const network = await enforceAuthLimit("direct-signup-ip", ip, 5, 15 * 60_000)
      if (!network.success) return throttled(network.reset)
    }
    const mailbox = await enforceAuthLimit("direct-signup-email", authThrottleEmail(email), 3, 60 * 60_000)
    if (!mailbox.success) return throttled(mailbox.reset)

    const [hashedPassword, existing] = await Promise.all([
      hash(password, 12),
      prisma.user.findFirst({
        where: { email: { equals: email, mode: "insensitive" } },
        select: { id: true },
      }),
    ])
    if (!existing) {
      await prisma.user.create({
        data: { name, email, hashedPassword, role: "user", emailVerified: null },
        select: { id: true },
      })
    }
    return signupResult()
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return signupResult()
    console.warn("Signup unavailable", { code: authDatabaseErrorCode(error) })
    return NextResponse.json({ error: "Signup is temporarily unavailable. Please try again shortly." }, { status: 503 })
  }
}
