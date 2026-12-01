import assert from "node:assert/strict"
import test from "node:test"

import { DEFAULT_API_POLICY, resolveApiPolicy } from "../lib/api/route-policy.ts"

test("unknown API routes fail closed to authenticated access", () => {
  const policy = resolveApiPolicy("/api/new-sensitive-endpoint", "GET")
  assert.equal(policy, DEFAULT_API_POLICY)
  assert.equal(policy.access, "authenticated")
})

test("catalog reads are public but catalog mutations are not", () => {
  assert.equal(resolveApiPolicy("/api/products", "GET").access, "public")
  assert.equal(resolveApiPolicy("/api/products/search", "GET").access, "public")
  assert.equal(resolveApiPolicy("/api/products", "POST").access, "authenticated")
  assert.equal(resolveApiPolicy("/api/products/item-1", "GET").access, "public")
  assert.equal(resolveApiPolicy("/api/products/item-1", "DELETE").access, "authenticated")
  assert.equal(resolveApiPolicy("/api/tax-rate", "GET").access, "public")
})

test("order and user-data endpoints require authentication", () => {
  const protectedRoutes = [
    ["/api/orders", "GET"],
    ["/api/orders/order-1", "PATCH"],
    ["/api/orders/order-1/payment", "POST"],
    ["/api/order-history", "GET"],
    ["/api/user/user-1", "GET"],
    ["/api/wishlist", "POST"],
  ]

  for (const [pathname, method] of protectedRoutes) {
    assert.equal(resolveApiPolicy(pathname, method).access, "authenticated")
  }
})

test("order creation uses strict rate limiting", () => {
  const policy = resolveApiPolicy("/api/orders", "POST")
  assert.equal(policy.access, "authenticated")
  assert.equal(policy.rateProfile, "strict")
})

test("staff communications require an allowed role and strict rate limiting", () => {
  for (const pathname of ["/api/sendSms", "/api/send-order-email", "/api/whatsapp/direct-message"]) {
    const policy = resolveApiPolicy(pathname, "POST")
    assert.equal(policy.access, "role")
    assert.deepEqual(policy.roles, ["admin", "supervisor"])
    assert.equal(policy.rateProfile, "strict")
  }
})

test("admin exports require an allowed staff role", () => {
  const policy = resolveApiPolicy("/api/admin/orders/export", "GET")
  assert.equal(policy.access, "role")
  assert.deepEqual(policy.roles, ["admin", "supervisor"])
})

test("customer balance adjustments require staff role and strict rate limiting", () => {
  const policy = resolveApiPolicy(
    "/api/admin/customers/507f1f77bcf86cd799439011/balance",
    "POST",
  )
  assert.equal(policy.access, "role")
  assert.deepEqual(policy.roles, ["admin", "supervisor"])
  assert.equal(policy.rateProfile, "strict")
})

test("tax administration is supervisor-only and storefront tax reads stay public", () => {
  for (const [pathname, method] of [
    ["/api/zoro/service-charge", "GET"],
    ["/api/zoro/service-charge", "POST"],
    ["/api/zoro/service-charge/tax-1", "PUT"],
    ["/api/zoro/service-charge/tax-1", "DELETE"],
  ]) {
    const policy = resolveApiPolicy(pathname, method)
    assert.equal(policy.access, "role")
    assert.deepEqual(policy.roles, ["supervisor"])
    assert.equal(policy.rateProfile, "strict")
  }
  assert.equal(resolveApiPolicy("/api/tax-rate", "GET").access, "public")
})

test("internal diagnostics and bulk deletion are never public", () => {
  assert.equal(resolveApiPolicy("/api/test-env", "GET").access, "internal")
  assert.equal(resolveApiPolicy("/api/products/bulk-delete", "POST").access, "internal")
})
