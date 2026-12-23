import { parseJsonWithSchema } from "@/lib/api/validation"
import prisma from "@/lib/prismadb"
import { authTokenDigest } from "@/lib/tokens"
import { NewPasswordSchema, ResetProofSchema } from "@/lib/validations/auth"
import { Prisma } from "@prisma/client"
import { hash } from "bcryptjs"
import { NextResponse } from "next/server"
import { z } from "zod"

const schema = z.object({ token: ResetProofSchema, password: NewPasswordSchema })
const invalidLink = () => NextResponse.json({ error: "This reset link is invalid, expired, or already used" }, { status: 400 })

export async function POST(request: Request) {
  const parsed = await parseJsonWithSchema(request, schema)
  if (!parsed.ok) return parsed.response
  const { token, password } = parsed.data
  // Previously issued UUID reset links remain usable until they expire.
  const storedToken = token.length === 64 ? authTokenDigest(token) : token

  try {
    const proof = await prisma.passwordResetToken.findUnique({ where: { token: storedToken } })
    if (!proof || proof.expires <= new Date()) return invalidLink()
    const hashedPassword = await hash(password, 12)
    const changed = await prisma.$transaction(async (tx) => {
      const changedAt = new Date()
      const claimed = await tx.passwordResetToken.deleteMany({
        where: { id: proof.id, token: storedToken, expires: { gt: changedAt } },
      })
      if (claimed.count !== 1) return false
      const updated = await tx.user.updateMany({
        where: { email: proof.email },
        data: { hashedPassword, passwordChangedAt: changedAt },
      })
      await tx.passwordResetToken.deleteMany({ where: { email: proof.email } })
      return updated.count === 1
    })
    if (!changed) return invalidLink()
    console.info("Account password reset completed")
    return NextResponse.json({ message: "Password updated. Sign in with your new password." })
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") return invalidLink()
    console.warn("Password reset failed")
    return NextResponse.json({ error: "Could not reset the password. Please try again." }, { status: 503 })
  }
}
