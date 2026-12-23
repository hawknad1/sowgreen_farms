import prisma from "@/lib/prismadb"

export const authAccountSelect = {
  id: true,
  email: true,
  name: true,
  role: true,
  balance: true,
  passwordChangedAt: true,
} as const

export function normalizeAuthEmail(email: string) {
  return email.trim().toLowerCase()
}

export function authThrottleEmail(email: string) {
  const normalized = normalizeAuthEmail(email)
  const [local, domain] = normalized.split("@")
  return domain === "gmail.com" || domain === "googlemail.com"
    ? `${local.split("+")[0].replaceAll(".", "")}@gmail.com`
    : normalized
}

export async function findAuthAccount(email: string) {
  const select = { ...authAccountSelect, hashedPassword: true }
  const exact = await prisma.user.findUnique({ where: { email }, select })
  if (exact) return exact

  // Continue to support existing addresses saved with mixed capitalization.
  const matches = await prisma.user.findMany({
    where: { email: { equals: email, mode: "insensitive" } }, select, take: 2,
  })
  return matches.length === 1 ? matches[0] : null
}

export function hasAuthSessionVersion(version: unknown, changedAt: Date | null) {
  return changedAt === null || version === changedAt.getTime()
}
