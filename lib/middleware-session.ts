import type { NextRequest } from "next/server"
import { getToken } from "next-auth/jwt"

/** JWT-based session for Edge middleware — avoids importing Prisma / Node engines. */
export async function getMiddlewareSession(req: NextRequest) {
  const secret = process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET
  if (!secret) {
    return null
  }

  const token = await getToken({
    req,
    secret,
    secureCookie: process.env.NODE_ENV === "production",
  })

  if (!token?.email) {
    return null
  }

  const id = (token.id as string | undefined) ?? token.sub
  if (!id) {
    return null
  }

  return {
    user: {
      id,
      email: token.email as string,
      name: (token.name as string | undefined) ?? null,
      role: (token.role as string) ?? "user",
      balance: (token.balance as number | undefined) ?? 0,
    },
  }
}
