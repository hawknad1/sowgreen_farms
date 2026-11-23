import { Prisma } from "@prisma/client"

const CONNECTION_ERROR_CODES = new Set([
  "P1001",
  "P1002",
  "P1011",
  "P2024",
])
const lastLogByOperation = new Map<string, number>()

export function isDatabaseUnavailable(error: unknown): boolean {
  if (error instanceof Prisma.PrismaClientInitializationError) return true

  if (!error || typeof error !== "object") return false
  const candidate = error as { name?: unknown; code?: unknown }

  return (
    candidate.name === "PrismaClientInitializationError" ||
    (typeof candidate.code === "string" &&
      CONNECTION_ERROR_CODES.has(candidate.code))
  )
}

export function logDatabaseFailure(operation: string, error: unknown) {
  const now = Date.now()
  const lastLog = lastLogByOperation.get(operation) ?? 0
  if (now - lastLog < 60_000) return
  lastLogByOperation.set(operation, now)

  const candidate =
    error && typeof error === "object"
      ? (error as { name?: unknown; code?: unknown })
      : null

  const type =
    typeof candidate?.name === "string" ? candidate.name : "UnknownError"
  const code =
    typeof candidate?.code === "string" ? `, code ${candidate.code}` : ""

  const message = `${operation} failed (${type}${code})`
  if (isDatabaseUnavailable(error)) {
    console.warn(message)
  } else {
    console.error(message)
  }
}
