import prisma from "@/lib/prismadb"
import { after } from "next/server"
import { z } from "zod"
import { toSafeTwilioError } from "./safe-error"

const checkoutConsent = z.object({
  whatsappOptIn: z.literal(true),
  customerPhone: z.string(),
})

export function scheduleOrderCancellationAlert(orderId: string, orderNumber: string) {
  const contentSid = process.env.TWILIO_ORDER_CANCELLATION_TEMPLATE_SID?.trim()
  if (!contentSid) return

  after(async () => {
    try {
      const { createTwilioClient, whatsappAddress } = await import("./twilio")
      const from = whatsappAddress(process.env.TWILIO_WHATSAPP_SENDER ?? "")
      const client = createTwilioClient({ timeout: 8_000, autoRetry: false })
      if (!client || !from || !/^HX[0-9a-f]{32}$/i.test(contentSid)) {
        console.warn("Order cancellation WhatsApp alerts are not fully configured")
        return
      }

      const order = await prisma.order.findUnique({
        where: { id: orderId },
        select: {
          status: true,
          whatsappOptIn: true,
          userWhatsappOptIn: true,
          shippingAddress: { select: { name: true } },
        },
      })
      if (order?.status !== "cancelled" || order.whatsappOptIn === false) return

      const consent = checkoutConsent.safeParse(order.userWhatsappOptIn)
      if (!consent.success) return
      const to = whatsappAddress(consent.data.customerPhone)
      if (!to || to === from) return

      const firstName = order.shippingAddress?.name?.trim().split(/\s+/, 1)[0] || "there"
      await client.messages.create({
        from,
        to,
        contentSid,
        contentVariables: JSON.stringify({ "1": firstName, "2": orderNumber }),
      })
    } catch (error) {
      const { code, status } = toSafeTwilioError(error)
      console.warn("Order cancellation WhatsApp alert failed", { orderNumber, code, status })
    }
  })
}
