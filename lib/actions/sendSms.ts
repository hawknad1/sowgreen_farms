import { getWhatsAppOrderUrl } from "@/app/(root)/checkout/WhatsappOrderLink"

export async function sendSms(order: any) {
  // Fix: Pass the order as an object with the expected structure
  const message = getWhatsAppOrderUrl(order)

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  }
  if (process.env.INTERNAL_API_KEY) {
    headers["x-internal-api-key"] = process.env.INTERNAL_API_KEY
  }

  try {
    const response = await fetch("/api/sendSms", {
      method: "POST",
      headers,
      body: JSON.stringify({
        to: order?.shippingAddress?.phone,
        message,
      }),
    })

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`)
    }

    return await response.json()
  } catch (error) {
    console.error("Error sending message:", error)
    throw error // Re-throw to allow handling by the caller
  }
}
