import prisma from "@/lib/prismadb"
import { getReservedOrderBalance } from "./order-balance"
import { applyOrderStockChanges, orderStockChanges } from "./order-stock"
import { nextOrderVersion, OrderWriteConflict } from "./order-write"

export async function cancelOrder(id: string, customerId?: string) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findFirst({
      where: { id, userId: customerId },
      select: {
        id: true,
        orderNumber: true,
        status: true,
        paymentAction: true,
        updatedAt: true,
        userId: true,
        balanceApplied: true,
        balanceDeducted: true,
        creditAppliedTotal: true,
      },
    })
    if (!order) return { outcome: "missing" } as const

    const summary = { id: order.id, orderNumber: order.orderNumber, status: "cancelled" }
    if (order.status === "cancelled") return { outcome: "unchanged", order: summary } as const

    const unpaid = order.paymentAction !== "paid"
    if (order.status === "delivered" || (customerId && (order.status !== "processing" || !unpaid))) {
      return { outcome: "ineligible" } as const
    }

    const claimed = await tx.order.updateMany({
      where: { id, updatedAt: order.updatedAt },
      data: {
        status: "cancelled",
        balanceApplied: unpaid ? false : undefined,
        updatedAt: nextOrderVersion(order.updatedAt),
      },
    })
    if (claimed.count !== 1) throw new OrderWriteConflict()

    if (unpaid) {
      const lines = await tx.productOrder.findMany({
        where: { orderId: id, quantity: { gt: 0 } },
        select: { productId: true, quantity: true, available: true },
      })
      await applyOrderStockChanges(tx, orderStockChanges(lines, []))

      if (order.userId && order.balanceApplied) {
        const balanceDelta = getReservedOrderBalance(order.creditAppliedTotal, order.balanceDeducted)
        if (balanceDelta !== 0) {
          await tx.user.update({
            where: { id: order.userId },
            data: { balance: { increment: balanceDelta } },
          })
        }
      }
    }

    return { outcome: "cancelled", order: summary } as const
  }, { maxWait: 3_000, timeout: 15_000 })
}
