import prisma from "@/lib/prismadb"
import { toSafeTwilioError } from "./safe-error"
import { createTwilioClient } from "./twilio"

const alertClient = createTwilioClient({ timeout: 8_000, autoRetry: false })

function whatsappAddress(phone: string): string | null {
  const value = phone.trim().replace(/^whatsapp:/i, "").replace(/[\s()-]/g, "")
  const international = /^0\d{9}$/.test(value)
    ? `+233${value.slice(1)}`
    : value.startsWith("00")
      ? `+${value.slice(2)}`
      : /^233\d{9}$/.test(value)
        ? `+${value}`
        : value

  return /^\+[1-9]\d{7,14}$/.test(international) ? `whatsapp:${international}` : null
}

export async function sendNewOrderAlert(orderNumber: string): Promise<void> {
  const contentSid = process.env.TWILIO_NEW_ORDER_TEMPLATE_SID?.trim()
  const from = whatsappAddress(process.env.TWILIO_WHATSAPP_SENDER ?? "")
  if (!alertClient || !from || !contentSid || !/^HX[0-9a-f]{32}$/i.test(contentSid)) {
    console.warn("New-order WhatsApp alerts are not fully configured")
    return
  }

  const staff = await prisma.staff.findMany({
    where: {
      role: { in: ["admin", "manager"], mode: "insensitive" },
      newOrderAlerts: true,
    },
    select: { phone: true },
  })
  const recipients = new Set<string>()
  for (const { phone } of staff) {
    const address = whatsappAddress(phone)
    if (address && address !== from) recipients.add(address)
  }

  if (!recipients.size) {
    console.warn("No opted-in admin or manager matched the new-order WhatsApp alert")
    return
  }

  const results = await Promise.allSettled(
    [...recipients].map((to) => alertClient.messages.create({
      from,
      to,
      contentSid,
      contentVariables: JSON.stringify({ "1": orderNumber }),
    })),
  )

  for (const result of results) {
    if (result.status === "rejected") {
      const { code, status } = toSafeTwilioError(result.reason)
      console.warn("New-order WhatsApp alert failed", { orderNumber, code, status })
    }
  }
}
