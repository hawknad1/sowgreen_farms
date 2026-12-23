import { enforceAuthLimit } from "@/lib/api/auth-rate-limit"
import { parseJsonWithSchema } from "@/lib/api/validation"
import { authThrottleEmail, normalizeAuthEmail } from "@/lib/auth-account"
import prisma from "@/lib/prismadb"
import { authTokenDigest, signupCodeDigest, SIGNUP_CODE_PREFIX, SIGNUP_TOKEN_PREFIX } from "@/lib/tokens"
import { SignupCodeDetailsSchema, SignupLinkDetailsSchema } from "@/lib/validations/auth"
import { Prisma } from "@prisma/client"
import { hash } from "bcryptjs"
import { NextResponse } from "next/server"
import { z } from "zod"

const schema = z.union([SignupCodeDetailsSchema, SignupLinkDetailsSchema])

export async function POST(request: Request) {
  const parsed = await parseJsonWithSchema(request, schema)
  if (!parsed.ok) return parsed.response
  const details = parsed.data
  const invalidProof = () => NextResponse.json({
    error: "code" in details
      ? "This signup code is incorrect, expired, or already used"
      : "This signup link is invalid, expired, or already used",
  }, { status: 400 })

  try {
    let where: Prisma.VerificationTokenWhereInput
    let prefix: string
    if ("code" in details) {
      const email = normalizeAuthEmail(details.email)
      const limit = await enforceAuthLimit("verify-signup-code", authThrottleEmail(email), 5, 10 * 60_000)
      if (!limit.success) {
        const retryAfter = Math.max(1, Math.ceil((limit.reset - Date.now()) / 1_000))
        return NextResponse.json({ error: "Too many code attempts. Wait a few minutes before trying again." }, {
          status: 429, headers: { "Retry-After": String(retryAfter) },
        })
      }
      prefix = SIGNUP_CODE_PREFIX
      const identifier = `${prefix}${email}`
      where = { identifier, token: signupCodeDigest(identifier, details.code) }
    } else {
      // Keep previously emailed links usable until their original expiry.
      prefix = SIGNUP_TOKEN_PREFIX
      const [id, secret] = details.token.split(".")
      where = { id, token: authTokenDigest(secret), identifier: { startsWith: prefix } }
    }

    const proof = await prisma.verificationToken.findFirst({
      where: { ...where, expires: { gt: new Date() } },
      select: { id: true, identifier: true, token: true },
    })
    if (!proof) return invalidProof()
    const email = proof.identifier.slice(prefix.length)
    const { name, password } = details
    const hashedPassword = await hash(password, 12)

    const created = await prisma.$transaction(async (tx) => {
      const emailVerified = new Date()
      const claimed = await tx.verificationToken.deleteMany({ where: { id: proof.id, token: proof.token, expires: { gt: emailVerified } } })
      if (claimed.count !== 1) return false
      const existing = await tx.user.findFirst({ where: { email: { equals: email, mode: "insensitive" } }, select: { id: true } })
      if (existing) return false
      await tx.user.create({ data: { name, email, hashedPassword, emailVerified }, select: { id: true } })
      await tx.verificationToken.deleteMany({
        where: { identifier: { in: [`${SIGNUP_TOKEN_PREFIX}${email}`, `${SIGNUP_CODE_PREFIX}${email}`] } },
      })
      return true
    })
    return created ? NextResponse.json({ message: "Account verified. You can sign in now." }, { status: 201 }) : invalidProof()
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && ["P2002", "P2034"].includes(error.code)) return invalidProof()
    console.warn("Email verification failed")
    return NextResponse.json({ error: "Could not verify the account. Please try again." }, { status: 503 })
  }
}
