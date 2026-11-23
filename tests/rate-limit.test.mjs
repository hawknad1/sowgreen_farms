import assert from "node:assert/strict"
import test from "node:test"

test("uses the bounded local limiter when Upstash is unavailable", async () => {
  const previousUrl = process.env.UPSTASH_REDIS_REST_URL
  const previousToken = process.env.UPSTASH_REDIS_REST_TOKEN
  delete process.env.UPSTASH_REDIS_REST_URL
  delete process.env.UPSTASH_REDIS_REST_TOKEN

  try {
    const { enforceRateLimit } = await import("../lib/api/rate-limit.ts")
    const req = new Request("https://example.test/api/test", {
      headers: { "x-real-ip": "rate-limit-test" },
    })

    for (let requestNumber = 1; requestNumber <= 20; requestNumber += 1) {
      const result = await enforceRateLimit({
        req,
        pathname: "/api/test",
        method: "POST",
        profile: "strict",
      })
      assert.equal(result.success, true)
    }

    const blocked = await enforceRateLimit({
      req,
      pathname: "/api/test",
      method: "POST",
      profile: "strict",
    })
    assert.equal(blocked.success, false)
    assert.equal(blocked.remaining, 0)
  } finally {
    if (previousUrl === undefined) delete process.env.UPSTASH_REDIS_REST_URL
    else process.env.UPSTASH_REDIS_REST_URL = previousUrl
    if (previousToken === undefined) delete process.env.UPSTASH_REDIS_REST_TOKEN
    else process.env.UPSTASH_REDIS_REST_TOKEN = previousToken
  }
})
