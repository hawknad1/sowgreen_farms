import { requireUser } from "@/lib/api/authz"
import { parseJsonWithSchema } from "@/lib/api/validation"
import { calculateUnusedReservedCredit } from "@/lib/order-balance"
import { paymentMatches, verifyPaystackReference } from "@/lib/paystack"
import prisma from "@/lib/prismadb"
import { revalidatePath } from "next/cache"
import { NextResponse } from "next/server"
import { z } from "zod"

const schema = z.object({ reference: z.string().trim().min(1).max(128) })

class PaymentConflict extends Error {}

export async function POST(
  request: Request,
  props: { params: Promise<{ id: string }> },
) {
  const { id } = await props.params
  const userResult = await requireUser()
  if (!userResult.ok) return userResult.response

  const parsed = await parseJsonWithSchema(request, schema)
  if (!parsed.ok) return parsed.response

  const order = await prisma.order.findUnique({
    where: { id },
    include: { shippingAddress: true },
  })
  if (!order) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 })
  }

  const actor = await prisma.user.findUnique({
    where: { email: userResult.email },
    select: { id: true, role: true },
  })
  const privileged = actor?.role === "admin" || actor?.role === "supervisor"
  if (!actor || (!privileged && actor.id !== order.userId)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }
  if (order.paymentAction === "paid") {
    return NextResponse.json({ order, alreadyPaid: true })
  }
  if (order.status !== "confirmed") {
    return NextResponse.json(
      { error: "This order must be confirmed before payment" },
      { status: 409 },
    )
  }

  const expectedAmount =
    order.updatedOrderTotal ??
    order.remainingAmount ??
    (order.total ?? 0) + (order.deliveryFee ?? 0)
  if (expectedAmount <= 0) {
    return NextResponse.json(
      { error: "This order has no outstanding card payment" },
      { status: 409 },
    )
  }

  const transaction = await verifyPaystackReference(parsed.data.reference)
  if (
    !paymentMatches({
      transaction,
      expectedAmount,
      expectedEmail: order.shippingAddress?.email ?? userResult.email,
    })
  ) {
    return NextResponse.json(
      { error: "Payment details do not match this order" },
      { status: 400 },
    )
  }

  try {
    const updated = await prisma.$transaction(async (tx) => {
      const referenceInUse = await tx.order.findFirst({
        where: {
          referenceNumber: transaction.reference,
          id: { not: order.id },
        },
        select: { id: true },
      })
      if (referenceInUse) throw new PaymentConflict()

      const claimed = await tx.order.updateMany({
        where: {
          id: order.id,
          status: "confirmed",
          paymentAction: { not: "paid" },
        },
        data: {
          paymentAction: "paid",
          referenceNumber: transaction.reference,
          paymentMode: transaction.channel,
          cardType: transaction.cardType,
          last4Digits: transaction.last4Digits,
          balanceApplied: true,
        },
      })
      if (claimed.count !== 1) throw new PaymentConflict()

      const orderTotal = (order.total ?? 0) + (order.deliveryFee ?? 0)
      if (order.balanceApplied) {
        const refund = calculateUnusedReservedCredit(
          orderTotal,
          order.balanceDeducted,
        )
        if (refund > 0 && order.userId) {
          await tx.user.update({
            where: { id: order.userId },
            data: { balance: { increment: refund } },
          })
          await tx.order.update({
            where: { id: order.id },
            data: {
              balanceDeducted: Math.max(
                0,
                (order.balanceDeducted ?? 0) - refund,
              ),
            },
          })
        }
      } else if (order.userId) {
        // Settle legacy orders that predate atomic balance reservation.
        const account = await tx.user.findUnique({
          where: { id: order.userId },
          select: { balance: true },
        })
        const currentBalance = account?.balance ?? 0
        const snapshot = order.creditAppliedTotal ?? 0
        const settlement =
          snapshot < 0
            ? Math.min(Math.abs(Math.min(currentBalance, 0)), Math.abs(snapshot))
            : -Math.min(
                Math.max(currentBalance, 0),
                Math.max(order.balanceDeducted ?? snapshot, 0),
                orderTotal,
              )
        if (settlement !== 0) {
          await tx.user.update({
            where: { id: order.userId },
            data: { balance: { increment: settlement } },
          })
        }
      }

      return tx.order.findUniqueOrThrow({ where: { id: order.id } })
    })

    revalidatePath("/account/order-history")
    revalidatePath(`/account/order-history/${order.orderNumber}`)
    return NextResponse.json(updated)
  } catch (error) {
    if (error instanceof PaymentConflict) {
      const current = await prisma.order.findUnique({ where: { id: order.id } })
      if (current?.paymentAction === "paid") {
        return NextResponse.json({ order: current, alreadyPaid: true })
      }
      return NextResponse.json(
        { error: "This payment was already processed" },
        { status: 409 },
      )
    }
    console.error("Order payment settlement failed", error)
    return NextResponse.json(
      { error: "Unable to settle this payment right now" },
      { status: 500 },
    )
  }
}
