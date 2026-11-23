import prisma from "@/lib/prismadb"
import { verifyPasswordResetToken } from "@/lib/tokens"
import { hash } from "bcryptjs"
import { NextResponse } from "next/server"
import { z } from "zod"

const ResetBodySchema = z.object({
  token: z.string().min(1, "Token is required"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128, "Password is too long"),
})

export async function POST(request: Request) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ message: "Invalid JSON body" }, { status: 400 })
  }

  const parsed = ResetBodySchema.safeParse(body)
  if (!parsed.success) {
    const fe = parsed.error.flatten().fieldErrors
    const msg =
      fe.password?.[0] ?? fe.token?.[0] ?? "Invalid input"
    return NextResponse.json({ message: msg }, { status: 400 })
  }

  const { token, password } = parsed.data

  try {
    // Verify token
    const verifiedToken = await verifyPasswordResetToken(token)

    if (!verifiedToken) {
      return NextResponse.json(
        { message: "Invalid or expired token" },
        { status: 400 }
      )
    }

    // Hash new password
    const hashedPassword = await hash(password, 10)

    // Update user hashedPassword
    await prisma.user.update({
      where: { email: verifiedToken.email },
      data: {
        hashedPassword: hashedPassword,
      },
    })

    // Delete all reset tokens for this user
    await prisma.passwordResetToken.deleteMany({
      where: { email: verifiedToken.email },
    })

    return NextResponse.json(
      { message: "Password updated successfully" },
      { status: 200 }
    )
  } catch (error) {
    console.error("Reset password error:", error)
    return NextResponse.json(
      { message: "Something went wrong" },
      { status: 500 }
    )
  }
}
