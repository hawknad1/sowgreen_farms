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
const MAX_LOCAL_WINDOWS = 10_000

function enforceLocalRateLimit(
  profile: RateProfile,
  key: string
): RateLimitResult {
  const now = Date.now()
  const limit = LOCAL_LIMITS[profile]
  const existing = localWindows.get(key)

  if (!existing || existing.reset <= now) {
    if (localWindows.size >= MAX_LOCAL_WINDOWS) {
      for (const [windowKey, window] of localWindows) {
        if (window.reset <= now) localWindows.delete(windowKey)
      }
      if (localWindows.size >= MAX_LOCAL_WINDOWS && !existing) {
        return { success: false, limit, remaining: 0, reset: now + LOCAL_WINDOW_MS }
      }
    }
    localWindows.set(key, { count: 1, reset: now + LOCAL_WINDOW_MS })
    return { success: true, limit, remaining: limit - 1, reset: now + LOCAL_WINDOW_MS }
  }

  existing.count += 1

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
  sharedFallback?: (key: string, limit: number, durationMs: number) => Promise<RateLimitResult>
}): Promise<RateLimitResult> {
  const { req, pathname, method, profile, session, sharedFallback } = params
  const limiter = getLimiter(profile)
  const identity = session?.user?.id ?? session?.user?.email ?? getClientIp(req)
  const key = `${method}:${pathname}:${identity}`
  const fallback = () => sharedFallback
    ? sharedFallback(key, LOCAL_LIMITS[profile], LOCAL_WINDOW_MS)
    : enforceLocalRateLimit(profile, key)

  if (!limiter) {
    return fallback()
  }

  if (Date.now() < remoteUnavailableUntil) {
    return fallback()
  }

  try {
    const result = await limiter.limit(key)
    if (result.reason === "timeout") throw new Error("Distributed rate limiter timed out")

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
        "Upstash rate limiter unavailable; using fallback limits"
      )
      lastRemoteFailureWarning = now
    }
    return fallback()
  }
}
