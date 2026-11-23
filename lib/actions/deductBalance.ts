function currency(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

export function deductBalance(
  balance: number | null | undefined,
  orderTotal: number,
): {
  updatedBalance: number
  updatedOrderTotal: number
  remainingAmount: number
  proceedToPaystack: boolean
  deductedBalance: number
} {
  const safeBalance = Number.isFinite(balance) ? currency(balance as number) : 0
  const safeOrderTotal = Number.isFinite(orderTotal)
    ? Math.max(0, currency(orderTotal))
    : 0

  if (safeBalance > 0) {
    const deductedBalance = Math.min(safeBalance, safeOrderTotal)
    const updatedBalance = currency(safeBalance - deductedBalance)
    const remainingAmount = currency(safeOrderTotal - deductedBalance)
    return {
      updatedBalance,
      updatedOrderTotal: remainingAmount,
      remainingAmount,
      proceedToPaystack: remainingAmount > 0,
      deductedBalance,
    }
  }

  const remainingAmount = currency(
    safeOrderTotal + (safeBalance < 0 ? Math.abs(safeBalance) : 0),
  )
  return {
    updatedBalance: 0,
    updatedOrderTotal: remainingAmount,
    remainingAmount,
    proceedToPaystack: remainingAmount > 0,
    deductedBalance: 0,
  }
}
