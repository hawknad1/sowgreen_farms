import type { NextRequest } from "next/server"
import { getToken } from "next-auth/jwt"
import { authAccountSelect, hasAuthSessionVersion } from "@/lib/auth-account"
import prisma from "@/lib/prismadb"

/** Read the current role and session version for protected requests. */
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
  if (!id || !/^[a-f\d]{24}$/i.test(id)) return null
  const user = await prisma.user.findUnique({ where: { id }, select: authAccountSelect })
  if (!user?.email || !hasAuthSessionVersion(token.passwordVersion, user.passwordChangedAt)) return null

  return {
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      balance: user.balance,
    },
  }
}
