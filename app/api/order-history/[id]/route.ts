import prisma from "@/lib/prismadb"
import { NextRequest, NextResponse } from "next/server"
import { requireUser } from "@/lib/api/authz"

export async function GET(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params
  try {
    const userResult = await requireUser()
    if (!userResult.ok) return userResult.response

    const orderNumber = params.id
    const order = await prisma.order.findUnique({
      where: { orderNumber },
      include: {
        shippingAddress: true,
        products: {
          include: {
            product: true, // Include product details in the response
          },
        },
      },
    })
    if (!order) {
      return NextResponse.json({ message: "Order not found" }, { status: 404 })
    }

    const actor = await prisma.user.findUnique({
      where: { email: userResult.email },
      select: { id: true, role: true },
    })
    const privileged = actor?.role === "admin" || actor?.role === "supervisor"
    if (!privileged && actor?.id !== order.userId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }
    return NextResponse.json(order)
  } catch (error) {
    console.error("Order history detail query failed", error)
    return NextResponse.json(
      { message: "Unable to fetch order" },
      { status: 500 },
    )
  }
}
