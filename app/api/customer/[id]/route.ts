import prisma from "@/lib/prismadb"
import { NextResponse } from "next/server"
import { requireRole } from "@/lib/api/authz"

export async function GET(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params
  const roleResult = await requireRole(["admin", "supervisor"])
  if (!roleResult.ok) return roleResult.response

  const id = params.id
  try {
    const customer = await prisma.customer.findMany({
      where: { id },
      include: {
        orders: true,
        shippingAddresses: true,
      },
    })

    return NextResponse.json(customer, { status: 200 })
  } catch (error) {
    console.log(error)
    return NextResponse.json(
      { message: "Couldnt fetch customer" },
      { status: 500 }
    )
  }
}
