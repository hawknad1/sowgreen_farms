import { createHash } from "node:crypto"
import type { Order, Prisma } from "@prisma/client"
import { z } from "zod"
import { liveWhatsAppEnabled, whatsappAddress } from "./twilio"

const consent = z.object({ whatsappOptIn: z.literal(true), customerPhone: z.string() })

export function recipients(order: Order, staff: { phone: string; fullName: string }[]) {
  const checkout = consent.safeParse(order.userWhatsappOptIn)
  const customer = checkout.success && order.whatsappOptIn !== false
    ? whatsappAddress(checkout.data.customerPhone) : null
  const seen = new Set([whatsappAddress(process.env.TWILIO_WHATSAPP_SENDER ?? "")])
  const jobs: { id: string; to: string; recipient: string; kind: string }[] = []

  function add(to: string, recipient: string, kind: string) {
    const id = createHash("sha256").update(JSON.stringify([
      order.id, order.updatedAt.getTime(), to, kind, to === customer ? "customer" : "staff",
    ])).digest("hex")
    jobs.push({ id, to, recipient, kind })
  }

  if (customer && !seen.has(customer)) {
    seen.add(customer)
    add(customer, "Customer", "Confirmation")
  }
  for (const person of staff) {
    const to = whatsappAddress(person.phone)
    if (!to || seen.has(to)) continue
    seen.add(to)
    add(to, person.fullName, "Confirmation")
    if (order.specialNotes?.trim()) add(to, person.fullName, "Customer note")
  }
  return jobs
}

// Persist the intended audience atomically with confirmation. Never store phone
// numbers or message bodies here. Dispatch rechecks current membership and consent.
export async function queueConfirmations(tx: Prisma.TransactionClient, order: Order) {
  const staff = await tx.staff.findMany({ select: { phone: true, fullName: true } })
  const jobs = recipients(order, staff)
  if (!jobs.length) return
  await tx.orderNotification.createMany({
    data: jobs.map(({ id, recipient, kind }) => ({
      id, orderId: order.id, orderVersion: order.updatedAt, recipient, kind,
      attempts: 0, status: liveWhatsAppEnabled() ? "Pending" : "Disabled",
    })),
  })
}
