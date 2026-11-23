// app/api/orders/[orderId]/messages/read/route.ts
import prisma from "@/lib/prismadb"
import { NextResponse } from "next/server"
import { requireUser } from "@/lib/api/authz"

export async function POST(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params
  try {
    const userResult = await requireUser()
    if (!userResult.ok) return userResult.response

    const actor = await prisma.user.findUnique({
      where: { email: userResult.email },
      select: { id: true, role: true },
    })
    const order = await prisma.order.findUnique({
      where: { id: params.id },
      select: { userId: true },
    })
    const privileged = actor?.role === "admin" || actor?.role === "supervisor"
    if (!actor || !order || (!privileged && actor.id !== order.userId)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    await prisma.whatsappMessage.updateMany({
      where: {
        orderId: params.id,
        sender: "admin",
        read: false,
      },
      data: {
        read: true,
        readAt: new Date(),
      },
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    return NextResponse.json(
      { error: "Failed to mark messages as read" },
      { status: 500 }
    )
  }
}
