import assert from "node:assert/strict"
import test from "node:test"
import { applyOrderStockChanges, InsufficientOrderStock, orderStockChanges } from "../lib/order-stock.ts"
import { nextOrderVersion } from "../lib/order-write.ts"

test("combines variants and ignores unavailable lines when releasing stock", () => {
  const lines = [
    { productId: "a", quantity: 2 },
    { productId: "a", quantity: 5, available: null },
    { productId: "a", quantity: 6, available: false },
    { productId: "b", quantity: 1 },
  ]
  assert.deepEqual(orderStockChanges(lines, []), [["a", -7], ["b", -1]])
  assert.deepEqual(orderStockChanges(lines, [{ productId: "a", quantity: 8 }]), [["a", 1], ["b", -1]])
})

test("sends one batch for 200 products even when their quantities differ", async () => {
  const changes = Array.from({ length: 200 }, (_, index) => [String(index), -(index + 1)])
  const commands = []
  const tx = { $runCommandRaw: async (command) => {
    commands.push(command)
    return { ok: 1, n: changes.length }
  } }
  await applyOrderStockChanges(tx, changes)
  assert.equal(commands.length, 1)
  assert.equal(commands[0].updates.length, 200)
  assert.deepEqual(commands[0].updates[199].u[0].$set.quantity, { $subtract: ["$quantity", -200] })
})

test("rejects a partial reservation so the enclosing transaction can roll back", async () => {
  let command
  const tx = { $runCommandRaw: async (input) => {
    command = input
    return { ok: 1, n: 1 }
  } }
  await assert.rejects(() => applyOrderStockChanges(tx, [["a", 3], ["b", -2]]), InsufficientOrderStock)
  assert.deepEqual(command.updates[0].q.quantity, { $gte: 3 })
  assert.equal(command.updates[1].q.quantity, undefined)
})

test("advances the order version even within the same millisecond", (context) => {
  context.mock.method(Date, "now", () => 1_000)
  assert.equal(nextOrderVersion(new Date(1_000)).getTime(), 1_001)
})
