import { createHmac } from "node:crypto"
import prisma from "@/lib/prismadb"

const collection = "AuthRateLimit"
let rateLimitIndex: Promise<unknown> | undefined

function ensureRateLimitIndex() {
  return rateLimitIndex ??= prisma.$runCommandRaw({
    createIndexes: collection,
    indexes: [{ key: { expiresAt: 1 }, expireAfterSeconds: 0, name: "expiresAt_ttl" }],
  }).catch((error) => {
    rateLimitIndex = undefined
    throw error
  })
}

export function authDatabaseErrorCode(error: unknown) {
  if (typeof error !== "object" || error === null) return undefined
  const { code, meta } = error as { code?: unknown; meta?: { code?: unknown } }
  const mongoCode = String(meta?.code ?? "")
  if (/^\d{1,6}$/.test(mongoCode)) return `MongoDB ${mongoCode}`
  return typeof code === "string" && /^P\d{4}$/.test(code) ? code : undefined
}

export function isAuthMutation(pathname: string, method: string) {
  return method === "POST" && (
    /^\/api\/auth\/(?:register|verify-email|forgot-password|reset-password)\/?$/.test(pathname) ||
    /^\/api\/auth\/(?:callback|signin)\/credentials\/?$/.test(pathname)
  )
}

export function authClientIdentity(request: Request) {
  // Vercel overwrites these headers. Other deployments must provide a trusted
  // reverse proxy that strips incoming copies before setting its client IP.
  const onVercel = process.env.VERCEL === "1"
  if (!onVercel && process.env.NODE_ENV === "production" && process.env.TRUST_PROXY_IP !== "1") {
    return "unknown-ip"
  }
  const header = onVercel ? "x-vercel-forwarded-for" : "x-forwarded-for"
  return request.headers.get(header)?.split(",")[0]?.trim().slice(0, 100) || "unknown-ip"
}

/** A shared auth budget even when the optional Upstash Redis service is unavailable. */
export async function enforceAuthLimit(scope: string, identity: string, limit: number, durationMs: number) {
  const secret = process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET
  if (!secret) throw new Error("Auth secret is missing")
  const key = createHmac("sha256", secret).update(scope).update("\0").update(identity).digest("hex")
  await ensureRateLimitIndex()

  const expired = { $lte: [{ $ifNull: ["$expiresAt", { $date: "1970-01-01T00:00:00.000Z" }] }, "$$NOW"] }
  const command = {
    findAndModify: collection,
    query: { _id: key },
    upsert: true,
    new: true,
    maxTimeMS: 3_000,
    update: [{ $set: {
      count: { $cond: [expired, 1, { $min: [{ $add: ["$count", 1] }, limit + 1] }] },
      expiresAt: { $cond: [expired, { $add: ["$$NOW", durationMs] }, "$expiresAt"] },
    } }],
  }
  let result
  try {
    result = await prisma.$runCommandRaw(command)
  } catch (error) {
    const code = authDatabaseErrorCode(error)
    // A competing worker can insert the new bucket first. Its request counts
    // against the same bucket, and the rejected upsert hasn't counted this one.
    if (code !== "MongoDB 11000" && code !== "MongoDB 112" && code !== "P2034") throw error
    result = await prisma.$runCommandRaw(command)
  }
  const counter = result.value as { count?: number; expiresAt?: { $date?: string } } | null
  if (typeof counter?.count !== "number") throw new Error("Invalid auth rate counter")
  const expiry = Date.parse(counter.expiresAt?.$date ?? "")
  return {
    success: counter.count <= limit,
    limit,
    remaining: Math.max(0, limit - counter.count),
    reset: Number.isFinite(expiry) ? expiry : Date.now() + durationMs,
  }
}
