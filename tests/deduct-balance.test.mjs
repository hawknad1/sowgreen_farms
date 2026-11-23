import assert from "node:assert/strict"
import test from "node:test"

import { deductBalance } from "../lib/actions/deductBalance.ts"

test("applies available credit without losing the amount deducted", () => {
  assert.deepEqual(deductBalance(25, 100), {
    updatedBalance: 0,
    updatedOrderTotal: 75,
    remainingAmount: 75,
    proceedToPaystack: true,
    deductedBalance: 25,
  })
})

test("keeps excess credit and produces no amount due", () => {
  assert.deepEqual(deductBalance(125, 100), {
    updatedBalance: 25,
    updatedOrderTotal: 0,
    remainingAmount: 0,
    proceedToPaystack: false,
    deductedBalance: 100,
  })
})

test("zero balance leaves the full order payable", () => {
  assert.equal(deductBalance(0, 100).remainingAmount, 100)
})

test("debit balance is added to the amount payable", () => {
  assert.equal(deductBalance(-15, 100).remainingAmount, 115)
})
