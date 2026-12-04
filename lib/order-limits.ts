export const MAX_ORDER_LINES = 200
export const ORDER_LINE_LIMIT_MESSAGE = `An order cannot contain more than ${MAX_ORDER_LINES} lines`

export function groupProductQuantities(quantities: Iterable<[string, number]>) {
  const groups = new Map<number, string[]>()
  for (const [productId, quantity] of quantities) {
    if (quantity === 0) continue
    const ids = groups.get(quantity)
    if (ids) ids.push(productId)
    else groups.set(quantity, [productId])
  }
  return groups
}
