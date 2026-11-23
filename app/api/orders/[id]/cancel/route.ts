import { requireUser } from "@/lib/api/authz"
import prisma from "@/lib/prismadb"
import { revalidatePath } from "next/cache"
import { NextResponse } from "next/server"

class CancellationConflict extends Error {}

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
  const order = await prisma.order.findFirst({
    where: { id, userId: actor.id },
    select: {
      id: true,
      orderNumber: true,
      status: true,
      paymentAction: true,
      balanceApplied: true,
      balanceDeducted: true,
      creditAppliedTotal: true,
      products: {
        where: { available: { not: false } },
        select: {
          productId: true,
          quantity: true,
          product: { select: { purchaseCount: true } },
        },
      },
    },
  })

  if (!order) {
    return NextResponse.json({ message: "Order not found" }, { status: 404 })
  }
  if (order.status !== "processing" || order.paymentAction === "paid") {
    return NextResponse.json(
      { message: "This order can no longer be cancelled online" },
      { status: 409 },
    )
  }

  try {
    await prisma.$transaction(async (transaction) => {
      const cancelled = await transaction.order.updateMany({
        where: {
          id: order.id,
          userId: actor.id,
          status: "processing",
          paymentAction: { not: "paid" },
        },
        data: { status: "cancelled", balanceApplied: false },
      })

      if (cancelled.count !== 1) throw new CancellationConflict()

      if (order.balanceApplied) {
        const balanceDelta =
          (order.creditAppliedTotal ?? 0) < 0
            ? order.creditAppliedTotal ?? 0
            : order.balanceDeducted ?? 0
        if (balanceDelta !== 0) {
          await transaction.user.update({
            where: { id: actor.id },
            data: { balance: { increment: balanceDelta } },
          })
        }
      }

      for (const item of order.products) {
        await transaction.product.update({
          where: { id: item.productId },
          data: {
            quantity: { increment: item.quantity },
            purchaseCount: Math.max(0, item.product.purchaseCount - item.quantity),
            isInStock: "in-stock",
          },
        })
      }
    })
  } catch (error) {
    if (error instanceof CancellationConflict) {
      return NextResponse.json(
        { message: "This order was already updated" },
        { status: 409 },
      )
    }
    console.error("Customer order cancellation failed", error)
    return NextResponse.json(
      { message: "Unable to cancel the order right now" },
      { status: 500 },
    )
  }

  revalidatePath("/account/order-history")
  revalidatePath(`/account/order-history/${order.orderNumber}`)
  return NextResponse.json({ status: "cancelled" })
}
