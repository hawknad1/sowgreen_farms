import { requireUser } from "@/lib/api/authz"
import prisma from "@/lib/prismadb"
import { NextResponse } from "next/server"

export async function GET() {
  const userResult = await requireUser()
  if (!userResult.ok) return userResult.response

  const user = await prisma.user.findUnique({
    where: { email: userResult.email },
    select: {
      id: true,
      name: true,
      email: true,
      balance: true,
      role: true,
      image: true,
      phone: true,
      createdAt: true,
      updatedAt: true,
    },
  })
  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 })
  }

  return NextResponse.json(
    {
      user: {
        ...user,
        createdAt: user.createdAt.toISOString(),
        updatedAt: user.updatedAt.toISOString(),
      },
    },
    { headers: { "Cache-Control": "no-store, max-age=0" } },
  )
}
