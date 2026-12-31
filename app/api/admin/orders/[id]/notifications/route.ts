import { requireRole } from "@/lib/api/authz"
import prisma from "@/lib/prismadb"
import { messageStatus } from "@/lib/twilio/staff"
import { canRetry } from "@/lib/twilio/notification-policy"
import { liveWhatsAppEnabled } from "@/lib/twilio/twilio"
import { notifyConfirmedOrder } from "@/lib/twilio/order-confirmation"
import { NextResponse } from "next/server"
import { z } from "zod"
import { parseJsonWithSchema } from "@/lib/api/validation"

type Context = { params: Promise<{ id: string }> }
const retrySchema = z.object({ id: z.string().regex(/^[a-f0-9]{64}$/), attempts: z.number().int().min(0).max(2) })

export async function POST(request: Request, { params }: Context) {
  const role = await requireRole(["admin", "supervisor"])
  if (!role.ok) return role.response
  const { id } = await params
  if (!/^[a-f\d]{24}$/i.test(id)) return NextResponse.json({ error: "Invalid ID" }, { status: 400 })
  const parsed = await parseJsonWithSchema(request, retrySchema)
  if (!parsed.ok) return parsed.response
  const row = await prisma.orderNotification.findUnique({ where: { id: parsed.data.id } })
  if (!liveWhatsAppEnabled() || !row?.orderVersion || row.orderId !== id ||
      row.attempts !== parsed.data.attempts || !canRetry(row)) {
    return NextResponse.json({ error: "Retry unavailable. Refresh the delivery report." }, { status: 409 })
  }
  await notifyConfirmedOrder(id, row.orderVersion.getTime(), parsed.data)
  return NextResponse.json({ ok: true })
}

export async function GET(_request: Request, { params }: Context) {
  const role = await requireRole(["admin", "supervisor"])
  if (!role.ok) return role.response
  const { id } = await params
  if (!/^[a-f\d]{24}$/i.test(id)) return NextResponse.json({ error: "Invalid ID" }, { status: 400 })
  const [order, rows] = await Promise.all([
    prisma.order.findUnique({ where: { id }, select: { status: true, updatedAt: true } }),
    prisma.orderNotification.findMany({ where: { orderId: id }, orderBy: { createdAt: "desc" } }),
  ])
  const report = []
  for (let i = 0; i < rows.length; i += 5) {
    report.push(...await Promise.all(rows.slice(i, i + 5).map(async row => {
      const { recipient, kind, createdAt, attempts } = row
      let status = row.status
      if (row.messageSid && !/^(read|failed|undelivered)\b/i.test(status)) {
        status = await messageStatus(row.messageSid).catch(() => "Unavailable")
        if (status !== "Unavailable" && status !== row.status) {
          await prisma.orderNotification.updateMany({
            where: { id: row.id, messageSid: row.messageSid, status: row.status },
            data: { status },
          })
        }
      }
      const retryable = liveWhatsAppEnabled() && order?.status === "confirmed" &&
        row.orderVersion?.getTime() === order.updatedAt.getTime() && canRetry({ status, attempts })
      return { id: row.id, recipient, kind, status, createdAt, attempts, retryable }
    })))
  }
  return NextResponse.json(report, { headers: { "Cache-Control": "private, no-store" } })
}
