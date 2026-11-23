export async function sendSms(order: any) {
  console.log("SMS SENT")
  const message = `View your order #${
    order?.id
  } on WhatsApp: https://wa.me/15557258086?text=${encodeURIComponent(
    `View Order #${order?.id}`
  )}`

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
      // Try to get error details from response
      const errorData = await response.json().catch(() => ({}))
      throw new Error(
        `Failed to send SMS: ${response.status} ${response.statusText}. ${
          errorData.error || ""
        }`
      )
    }

    return await response.json()
  } catch (error) {
    console.error("Full SMS error:", error)
    throw error
  }
}
