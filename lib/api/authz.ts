import { auth } from "@/auth"
import prisma from "@/lib/prismadb"
import { NextResponse } from "next/server"

type Role = "admin" | "supervisor"

export async function requireUser() {
  const session = await auth()
  const email = session?.user?.email?.trim()

  if (!email) {
    return {
      ok: false as const,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    }
  }

  return {
    ok: true as const,
    session,
    email,
  }
}

export async function requireRole(roles: Role[]) {
  const userResult = await requireUser()
  if (!userResult.ok) {
    return {
      ok: false as const,
      response: userResult.response,
    }
  }

  const actor = await prisma.user.findUnique({
    where: { email: userResult.email },
    select: { id: true, email: true, role: true },
  })

  if (!actor) {
    return {
      ok: false as const,
      response: NextResponse.json({ error: "User not found" }, { status: 404 }),
    }
  }

  if (!roles.includes((actor.role ?? "user") as Role)) {
    return {
      ok: false as const,
      response: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
    }
  }

  return {
    ok: true as const,
    actor,
    session: userResult.session,
  }
}
