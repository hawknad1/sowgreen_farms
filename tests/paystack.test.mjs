import assert from "node:assert/strict"
import test from "node:test"

import { paymentMatches } from "../lib/paystack.ts"
import { toPaystackError } from "../lib/paystack-client-error.ts"

const validTransaction = {
  reference: "paystack-reference",
  status: "success",
  amount: 12550,
  currency: "GHS",
  customerEmail: "customer@example.com",
}

test("accepts a successful payment only when all order details match", () => {
  assert.equal(
    paymentMatches({
      transaction: validTransaction,
      expectedAmount: 125.5,
      expectedEmail: "CUSTOMER@example.com",
    }),
    true,
  )
})

test("rejects unsuccessful, underpaid, wrong-currency, and wrong-customer payments", () => {
  const mismatches = [
    { ...validTransaction, status: "failed" },
    { ...validTransaction, amount: validTransaction.amount - 1 },
    { ...validTransaction, currency: "NGN" },
    { ...validTransaction, customerEmail: "attacker@example.com" },
    { ...validTransaction, customerEmail: undefined },
  ]

  for (const transaction of mismatches) {
    assert.equal(
      paymentMatches({
        transaction,
        expectedAmount: 125.5,
        expectedEmail: "customer@example.com",
      }),
      false,
    )
  }
})

test("compares Paystack minor units using the rounded expected amount", () => {
  assert.equal(
    paymentMatches({
      transaction: { ...validTransaction, amount: 1001 },
      expectedAmount: 10.005,
      expectedEmail: "customer@example.com",
    }),
    true,
  )
})

test("preserves Paystack's plain-object error messages", () => {
  assert.equal(
    toPaystackError({ message: "Invalid public key" }).message,
    "Invalid public key",
  )
  assert.equal(
    toPaystackError({ data: { message: "Checkout is unavailable" } }).message,
    "Checkout is unavailable",
  )
  assert.equal(
    toPaystackError({
      message: "Invalid transaction parameters",
      issues: [{ message: "Invalid parameter type: firstName" }],
    }).message,
    "Invalid transaction parameters: Invalid parameter type: firstName",
  )
})

test("uses a useful fallback for non-descriptive Paystack failures", () => {
  assert.match(toPaystackError(false).message, /connect to Paystack/i)
})
