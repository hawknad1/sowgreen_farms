import { Prisma } from "@prisma/client"

export class OrderWriteConflict extends Error {}

export function isOrderWriteConflict(error: unknown) {
  return error instanceof OrderWriteConflict || (
    error instanceof Prisma.PrismaClientKnownRequestError && (
      error.code === "P2034" ||
      (error.code === "P2010" && String(error.meta?.code) === "112")
    )
  )
}

export function nextOrderVersion(previous: Date) {
  return new Date(Math.max(Date.now(), previous.getTime() + 1))
}
