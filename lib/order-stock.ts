import type { Prisma } from "@prisma/client"

export class InsufficientOrderStock extends Error {}

type StockLine = { productId: string; quantity: number; available?: boolean | null }

export function orderStockChanges(before: StockLine[], after: StockLine[]) {
  const changes = new Map<string, number>()
  for (const { productId, quantity, available } of before) {
    if (available !== false) changes.set(productId, (changes.get(productId) ?? 0) - quantity)
  }
  for (const { productId, quantity, available } of after) {
    if (available !== false) changes.set(productId, (changes.get(productId) ?? 0) + quantity)
  }
  return [...changes].filter(([, delta]) => delta !== 0)
}

export async function applyOrderStockChanges(tx: Prisma.TransactionClient, changes: [string, number][]) {
  if (!changes.length) return

  // Bulk update in the Prisma transaction's MongoDB session, including when
  // every product has a different quantity. Clamp counts from older orders.
  const stock = await tx.$runCommandRaw({
    update: "Product",
    updates: changes.map(([productId, delta]) => ({
      q: { _id: { $oid: productId }, ...(delta > 0 ? { quantity: { $gte: delta } } : {}) },
      u: [
        { $set: {
          quantity: { $subtract: ["$quantity", delta] },
          purchaseCount: { $max: [0, { $add: [{ $ifNull: ["$purchaseCount", 0] }, delta] }] },
          updatedAt: "$$NOW",
        } },
        { $set: { isInStock: { $cond: [{ $gt: ["$quantity", 0] }, "in-stock", "out-of-stock"] } } },
      ],
    })),
  })
  if (stock.ok !== 1 || stock.writeErrors || stock.writeConcernError) {
    throw new Error("The order stock update failed")
  }
  if (stock.n !== changes.length) throw new InsufficientOrderStock()
}
