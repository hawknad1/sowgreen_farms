const roundCurrency = (value: number) =>
  Math.round((value + Number.EPSILON) * 100) / 100

export function getReservedOrderBalance(
  balanceSnapshot: number | null | undefined,
  creditReserved: number | null | undefined,
) {
  const snapshot = Number.isFinite(balanceSnapshot) ? Number(balanceSnapshot) : 0
  if (snapshot < 0) return snapshot
  return Math.max(
    0,
    Number.isFinite(creditReserved) ? Number(creditReserved) : 0,
  )
}

export function calculateReservedAmountDue(
  orderTotal: number,
  balanceSnapshot: number | null | undefined,
  creditReserved: number | null | undefined,
) {
  const total = Math.max(0, Number.isFinite(orderTotal) ? orderTotal : 0)
  const reservedBalance = getReservedOrderBalance(
    balanceSnapshot,
    creditReserved,
  )

  return roundCurrency(
    reservedBalance < 0
      ? total + Math.abs(reservedBalance)
      : Math.max(0, total - reservedBalance),
  )
}

export function calculateUnusedReservedCredit(
  orderTotal: number,
  creditReserved: number | null | undefined,
) {
  const total = Math.max(0, Number.isFinite(orderTotal) ? orderTotal : 0)
  const reserved = Math.max(
    0,
    Number.isFinite(creditReserved) ? Number(creditReserved) : 0,
  )
  return roundCurrency(Math.max(0, reserved - total))
}
