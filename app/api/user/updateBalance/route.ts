import { requireRole } from "@/lib/api/authz"
import { parseJsonWithSchema } from "@/lib/api/validation"
import prisma from "@/lib/prismadb"
import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"

const bodySchema = z.object({
  userId: z.string().min(1, "userId is required"),
  newBalance: z.number().min(0, "newBalance must be non-negative"),
})

export async function POST(req: NextRequest) {
  try {
    const roleResult = await requireRole(["admin", "supervisor"])
    if (!roleResult.ok) return roleResult.response

    const parsed = await parseJsonWithSchema(req, bodySchema)
    if (!parsed.ok) return parsed.response
    const { userId, newBalance } = parsed.data

    const user = await prisma.user.update({
      where: { id: userId },
      data: { balance: parseFloat(newBalance.toFixed(2)) },
    })

    return NextResponse.json(
      { message: "Balance updated successfully", user },
      { status: 200 }
    )
  } catch (error: any) {
    console.error("Error updating balance:", error)
    if (error?.code === "P2025") {
      return NextResponse.json({ error: "User not found" }, { status: 404 })
    }
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}
