import { Ratelimit } from "@upstash/ratelimit"
import { Redis } from "@upstash/redis/cloudflare"
import type { RateProfile } from "./route-policy"

type RateLimitResult = {
  success: boolean
  limit?: number
  remaining?: number
  reset?: number
}

type SessionLike = {
  user?: {
    id?: string
    email?: string
  }
}

let rateLimiters: Partial<Record<RateProfile, Ratelimit>> = {}

const LOCAL_WINDOW_MS = 60_000
const LOCAL_LIMITS: Record<RateProfile, number> = {
  strict: 20,
  medium: 80,
  relaxed: 180,
}
const localWindows = new Map<string, { count: number; reset: number }>()
let lastRemoteFailureWarning = 0
let remoteUnavailableUntil = 0

function enforceLocalRateLimit(
  profile: RateProfile,
  key: string
): RateLimitResult {
  const now = Date.now()
  const limit = LOCAL_LIMITS[profile]
  const existing = localWindows.get(key)

  if (!existing || existing.reset <= now) {
    localWindows.set(key, { count: 1, reset: now + LOCAL_WINDOW_MS })
    return { success: true, limit, remaining: limit - 1, reset: now + LOCAL_WINDOW_MS }
  }

  existing.count += 1

  // Bound memory if an attacker continually supplies unique identities.
  if (localWindows.size > 10_000) {
    for (const [windowKey, window] of localWindows) {
      if (window.reset <= now) localWindows.delete(windowKey)
    }
    if (localWindows.size > 10_000) localWindows.clear()
  }

  return {
    success: existing.count <= limit,
    limit,
    remaining: Math.max(0, limit - existing.count),
    reset: existing.reset,
  }
}

function getRedisClient(): Redis | null {
  const url = process.env.UPSTASH_REDIS_REST_URL
  const token = process.env.UPSTASH_REDIS_REST_TOKEN

  if (!url || !token) {
    return null
  }

  return new Redis({ url, token })
}

function getLimiter(profile: RateProfile): Ratelimit | null {
  if (rateLimiters[profile]) {
    return rateLimiters[profile] as Ratelimit
  }

  const redis = getRedisClient()
  if (!redis) {
    return null
  }

  const limiter =
    profile === "strict"
      ? new Ratelimit({ redis, limiter: Ratelimit.fixedWindow(20, "1 m"), prefix: "sowgreen:strict" })
      : profile === "medium"
        ? new Ratelimit({ redis, limiter: Ratelimit.fixedWindow(80, "1 m"), prefix: "sowgreen:medium" })
        : new Ratelimit({ redis, limiter: Ratelimit.fixedWindow(180, "1 m"), prefix: "sowgreen:relaxed" })

  rateLimiters[profile] = limiter
  return limiter
}

function getClientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for")
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() ?? "unknown-ip"
  }
  return req.headers.get("x-real-ip") ?? "unknown-ip"
}

export async function enforceRateLimit(params: {
  req: Request
  pathname: string
  method: string
  profile: RateProfile
  session?: SessionLike | null
}): Promise<RateLimitResult> {
  const { req, pathname, method, profile, session } = params
  const limiter = getLimiter(profile)
  const identity = session?.user?.id ?? session?.user?.email ?? getClientIp(req)
  const key = `${method}:${pathname}:${identity}`

  if (!limiter) {
    return enforceLocalRateLimit(profile, key)
  }

  if (Date.now() < remoteUnavailableUntil) {
    return enforceLocalRateLimit(profile, key)
  }

  try {
    const result = await limiter.limit(key)

    return {
      success: result.success,
      limit: result.limit,
      remaining: result.remaining,
      reset: result.reset,
    }
  } catch {
    const now = Date.now()
    remoteUnavailableUntil = now + 60_000
    if (now - lastRemoteFailureWarning >= 60_000) {
      console.warn(
        "Distributed rate limiter unavailable; using the in-process fallback"
      )
      lastRemoteFailureWarning = now
    }
    return enforceLocalRateLimit(profile, key)
  }
}
