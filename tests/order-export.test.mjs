import assert from "node:assert/strict"
import test from "node:test"
import { calendarDay, deliveredOrderSplit, deliveryExportDay, parseExportDay } from "../lib/order-export.ts"

test("preserves selected calendar dates and rejects invalid dates", () => {
  assert.equal(calendarDay(new Date(2026, 6, 1)), "2026-07-01")
  assert.equal(parseExportDay("2026-07-01")?.toISOString(), "2026-07-01T00:00:00.000Z")
  assert.equal(parseExportDay("2026-02-30"), null)
  assert.equal(deliveryExportDay("Wednesday, Jul 1st, 2026"), "2026-07-01")
  assert.equal(deliveryExportDay("Jul, 1, 2026"), "2026-07-01")
  assert.equal(deliveryExportDay("2026-07-01"), "2026-07-01")
  assert.equal(deliveryExportDay("Feb 30th, 2026"), null)
})

test("adds delivery only to Sowgreen's pre-tax merchandise proceeds", () => {
  const lines = [
    { price: 22.4, baseUnitPrice: 20, quantity: 3 },
    { price: 5.01, baseUnitPrice: 5, quantity: 2 },
    { price: 25, quantity: 2, available: false },
  ]
  assert.deepEqual(deliveredOrderSplit(lines, 0), [7.22, 70])
  assert.deepEqual(deliveredOrderSplit(lines, 12.55), [7.22, 82.55])
  assert.deepEqual(deliveredOrderSplit([{ price: 10, quantity: 1 }], 12), [
    "Review pricing", "Review pricing",
  ])
})
