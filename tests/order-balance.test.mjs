import assert from "node:assert/strict"
import test from "node:test"
import {
  calculateReservedAmountDue,
  calculateUnusedReservedCredit,
  getReservedOrderBalance,
} from "../lib/order-balance.ts"

test("adds a reserved debit to the order total", () => {
  assert.equal(calculateReservedAmountDue(50, -100, 0), 150)
})

test("only applies credit actually reserved by this order", () => {
  assert.equal(calculateReservedAmountDue(80, 100, 50), 30)
  assert.equal(getReservedOrderBalance(100, 50), 50)
})

test("identifies credit to refund when an order becomes cheaper", () => {
  assert.equal(calculateUnusedReservedCredit(30, 50), 20)
})
