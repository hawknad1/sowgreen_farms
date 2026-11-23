import prisma from "@/lib/prismadb"
import { NextResponse } from "next/server"
import { requireRole } from "@/lib/api/authz"

export const dynamic = "force-dynamic"

export async function GET(req: Request) {
  try {
    const roleResult = await requireRole(["admin", "supervisor"])
    if (!roleResult.ok) return roleResult.response

    const address = await prisma.shippingAddress.findMany()
    return NextResponse.json(address, { status: 200 })
  } catch (error) {
    console.log(error)
    return NextResponse.json(
      { message: "Couldnt fetch shipping address!" },
      { status: 500 }
    )
  }
}
