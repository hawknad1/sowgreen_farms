import { requireUser } from "@/lib/api/authz"
import { parseJsonWithSchema } from "@/lib/api/validation"
import prisma from "@/lib/prismadb"
import { revalidatePath } from "next/cache"
import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"

const notesSchema = z.object({
  specialNotes: z.string().trim().max(1000),
})

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const userResult = await requireUser()
  if (!userResult.ok) return userResult.response

  const parsed = await parseJsonWithSchema(request, notesSchema)
  if (!parsed.ok) return parsed.response

  const actor = await prisma.user.findUnique({
    where: { email: userResult.email },
    select: { id: true },
  })
  if (!actor) {
    return NextResponse.json({ message: "User not found" }, { status: 404 })
  }

  const { id } = await params
  const order = await prisma.order.findFirst({
    where: { id, userId: actor.id },
    select: { id: true, orderNumber: true, status: true, paymentAction: true },
  })
  if (!order) {
    return NextResponse.json({ message: "Order not found" }, { status: 404 })
  }
  if (order.status !== "processing" || order.paymentAction === "paid") {
    return NextResponse.json(
      { message: "Notes can no longer be changed for this order" },
      { status: 409 },
    )
  }

  const updated = await prisma.order.updateMany({
    where: {
      id: order.id,
      userId: actor.id,
      status: "processing",
      paymentAction: { not: "paid" },
    },
    data: { specialNotes: parsed.data.specialNotes || null },
  })
  if (updated.count !== 1) {
    return NextResponse.json(
      { message: "This order was updated. Refresh and try again." },
      { status: 409 },
    )
  }

  revalidatePath(`/account/order-history/${order.orderNumber}`)
  return NextResponse.json({ specialNotes: parsed.data.specialNotes })
}
