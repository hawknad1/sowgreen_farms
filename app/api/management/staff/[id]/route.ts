import prisma from "@/lib/prismadb"
import { NextResponse } from "next/server"
import { requireRole } from "@/lib/api/authz"
import { changeStaff } from "@/lib/api/staff"

type Context = { params: Promise<{ id: string }> }

async function mutate(request: Request, { params }: Context) {
  return changeStaff(request, (await params).id)
}

export { mutate as PUT, mutate as DELETE, mutate as PATCH }

export async function GET(_request: Request, { params }: Context) {
  const role = await requireRole(["admin", "supervisor"])
  if (!role.ok) return role.response
  const { id } = await params
  if (!/^[a-f\d]{24}$/i.test(id)) return NextResponse.json({ error: "Invalid staff ID" }, { status: 400 })
  const staff = await prisma.staff.findUnique({ where: { id }, omit: { greetingSid: true } })
  return NextResponse.json(staff, { status: staff ? 200 : 404 })
}
