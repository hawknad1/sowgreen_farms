import { requireUser } from "@/lib/api/authz"
import { cancelOrder } from "@/lib/order-cancellation"
import { isOrderWriteConflict } from "@/lib/order-write"
import prisma from "@/lib/prismadb"
import { scheduleOrderCancellationAlert } from "@/lib/twilio/order-cancellation-alert"
import { revalidatePath } from "next/cache"
import { NextResponse } from "next/server"

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const userResult = await requireUser()
  if (!userResult.ok) return userResult.response

  const actor = await prisma.user.findUnique({
    where: { email: userResult.email },
    select: { id: true },
  })
  if (!actor) {
    return NextResponse.json({ message: "User not found" }, { status: 404 })
  }

  const { id } = await params
  try {
    const result = await cancelOrder(id, actor.id)
    if (result.outcome === "missing") {
      return NextResponse.json({ message: "Order not found" }, { status: 404 })
    }
    if (result.outcome === "ineligible") {
      return NextResponse.json({ message: "This order can no longer be cancelled online" }, { status: 409 })
    }
    if (result.outcome === "cancelled") {
      scheduleOrderCancellationAlert(result.order.id, result.order.orderNumber)
      revalidatePath("/account/order-history")
      revalidatePath(`/account/order-history/${result.order.orderNumber}`)
    }
    return NextResponse.json({ status: result.order.status })
  } catch (error) {
    if (isOrderWriteConflict(error)) {
      return NextResponse.json({ message: "This order was already updated" }, { status: 409 })
    }
    console.error("Customer order cancellation failed", error)
    return NextResponse.json({ message: "Unable to cancel the order right now" }, { status: 500 })
  }
}
