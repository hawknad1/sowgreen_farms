import { recipients } from "./confirmation-queue"
import { canRetry, validTemplate } from "./notification-policy"
import prisma from "@/lib/prismadb"
import { prepareOrderDetails, prepareOrderPickupDetails } from "./prepareOrderDetails"
import { getTemplateMapFromBase64, getTemplateMapPickupFromBase64 } from "./template"
import { createTwilioClient, liveWhatsAppEnabled, whatsappAddress } from "./twilio"
import { toSafeTwilioError } from "./safe-error"

const client = createTwilioClient({ timeout: 8000, autoRetry: false })

type Template = { contentSid?: string; contentVariables: string }

function template(contentSid: string | undefined, values: (string | undefined)[]): Template {
  const variables = values.map((value, index) => [
    String(index + 1), value?.replace(/\s+/g, " ").trim().slice(0, 70) || "—",
  ])
  return { contentSid, contentVariables: JSON.stringify(Object.fromEntries(variables)) }
}

export async function notifyConfirmedOrder(orderId: string, version: number, retry?: { id: string; attempts: number }) {
  if (!liveWhatsAppEnabled()) return
  const [order, staff] = await Promise.all([
    prisma.order.findUnique({
      where: { id: orderId },
      include: {
        dispatchRider: true, shippingAddress: true,
        products: { include: { product: { select: { title: true, partner: { select: { brand: true } } } } } },
      },
    }),
    prisma.staff.findMany({ select: { phone: true, fullName: true, jobTitle: true } }),
  ])
  if (order?.updatedAt.getTime() !== version || order.status !== "confirmed" || !order.shippingAddress) return
  const shipping = order.shippingAddress
  const home = shipping.deliveryMethod?.includes("Home Delivery")
  const prepare = home ? prepareOrderDetails : prepareOrderPickupDetails
  const details = prepare({
    ...order,
    shippingAddress: shipping,
    deliveryDate: order.deliveryDate ?? "",
    dispatchRider: order.dispatchRider ?? { fullName: "Not assigned", phone: "" },
    total: order.total ?? 0,
    deliveryFee: order.deliveryFee ?? 0,
    updatedOrderTotal: order.updatedOrderTotal ?? order.totalDue ?? order.total ?? 0,
    creditAppliedTotal: order.creditAppliedTotal ?? 0,
    products: order.products.map(line => ({
      ...line, quantityTotal: Number(line.quantityTotal ?? (line.price ?? 0) * line.quantity),
      available: line.available !== false,
    })),
  }, shipping, 0, staff)
  const { baseVariables, productLines, summaryValues, contactValues } = details
  const map = home ? getTemplateMapFromBase64() : getTemplateMapPickupFromBase64()
  const variables = [...baseVariables, ...productLines, ...summaryValues, ...contactValues]
  const key = variables.length + "var"
  const confirmation = variables.length <= (home ? 32 : 30) && validTemplate(map[key])
    ? template(map[key], variables)
    : template(map[home ? "15var_btn" : "13var_btn"], [
        ...baseVariables, "Use View Ordered Items for the full list.", ...summaryValues, ...contactValues, order.id,
      ])
  const from = whatsappAddress(process.env.TWILIO_WHATSAPP_SENDER ?? "")
  const rows = await prisma.orderNotification.findMany({ where: { orderId, orderVersion: order.updatedAt } })
  const jobs = recipients(order, staff)
  const byId = new Map(jobs.map(job => [job.id, job]))

  async function send(row: typeof rows[number]) {
    if (retry ? row.id !== retry.id || row.attempts !== retry.attempts || !canRetry(row) : row.status !== "Pending") return
    const job = byId.get(row.id)
    const where = { id: row.id, attempts: row.attempts, status: row.status }
    if (!job) {
      await prisma.orderNotification.updateMany({ where, data: { status: "Recipient no longer eligible" } })
      return
    }
    const payload = job.kind === "Confirmation" ? confirmation :
      template(process.env.TWILIO_TEMPLATE_CONTENT_SID_CUSTOMER_NOTES, [order.orderNumber, order.specialNotes])
    const missing = !client || !from ? "sender or credentials" :
      !validTemplate(payload.contentSid) ? (job.kind === "Customer note" ? "notes template" :
        home ? "home template map" : "pickup template map") : null
    if (missing) {
      await prisma.orderNotification.updateMany({ where, data: { status: "Not configured: " + missing } })
      return
    }
    // Exactly one worker may claim this attempt. A timeout or crash after
    // claiming is ambiguous and must never cause a second automatic send.
    const claim = await prisma.orderNotification.updateMany({
      where, data: { status: "Sending", attempts: { increment: 1 }, messageSid: null },
    })
    if (!claim.count) return
    let status = "Unknown"
    let messageSid: string | null = null
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const message = await client.messages.create({ from, to: job.to, ...payload })
        status = message.status
        messageSid = message.sid
        break
      } catch (error) {
        const failure = toSafeTwilioError(error)
        if (failure.status === 429 && attempt === 0) {
          await new Promise(resolve => setTimeout(resolve, 1000))
          continue
        }
        if (failure.status >= 400 && failure.status < 500 && failure.status !== 408) {
          status = "Failed" + (failure.code ? " (" + failure.code + ")" : "")
        }
        break
      }
    }
    await prisma.orderNotification.update({ where: { id: row.id }, data: { messageSid, status } })
  }

  for (let i = 0; i < rows.length; i += 5) {
    const results = await Promise.allSettled(rows.slice(i, i + 5).map(send))
    if (results.some(result => result.status === "rejected")) {
      console.warn("Confirmation tracking incomplete", { orderId })
    }
  }
}
