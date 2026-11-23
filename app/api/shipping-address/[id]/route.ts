import prisma from "@/lib/prismadb"
import { NextResponse } from "next/server"
import { requireUser } from "@/lib/api/authz"

async function canAccessAddress(email: string, userId?: string | null) {
  const actor = await prisma.user.findUnique({
    where: { email },
    select: { id: true, role: true },
  })
  return Boolean(
    actor &&
      (actor.role === "admin" || actor.role === "supervisor" || actor.id === userId)
  )
}

export async function GET(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params
  const id = params.id

  try {
    const userResult = await requireUser()
    if (!userResult.ok) return userResult.response

    const address = await prisma.shippingAddress.findUnique({
      where: { id },
    })
    if (!address) {
      return NextResponse.json({ message: "Shipping address not found" }, { status: 404 })
    }
    if (!(await canAccessAddress(userResult.email, address.userId))) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }
    return NextResponse.json(address, { status: 200 })
  } catch (error) {
    console.log(error)
    return NextResponse.json({ message: "Couldnt fetch shipping address" })
  }
}

export async function PUT(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params
  const id = params.id
  try {
    const userResult = await requireUser()
    if (!userResult.ok) return userResult.response

    const existing = await prisma.shippingAddress.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json({ message: "Shipping address not found" }, { status: 404 })
    }
    if (!(await canAccessAddress(userResult.email, existing.userId))) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const { address, city, deliveryMethod, email, phone, name, region } =
      await req.json()
    const actor = await prisma.user.findUnique({
      where: { email: userResult.email },
      select: { role: true },
    })
    const privileged = actor?.role === "admin" || actor?.role === "supervisor"
    if (!privileged && email !== userResult.email) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const updatedAddress = await prisma.shippingAddress.update({
      where: { id },
      data: { address, city, deliveryMethod, email, phone, name, region },
    })
    return NextResponse.json(updatedAddress, { status: 200 })
  } catch (error) {
    console.log(error)
    return NextResponse.json({ message: "Couldnt updated shipping address" })
  }
}
