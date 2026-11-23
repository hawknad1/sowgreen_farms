import { NextResponse } from "next/server"
import twilio from "twilio"

export async function POST(request: Request) {
  const authToken = process.env.TWILIO_AUTH_TOKEN
  if (!authToken) {
    return NextResponse.json({ error: "Configuration error" }, { status: 500 })
  }

  try {
    const formData = await request.formData()
    const params: Record<string, string> = {}
    formData.forEach((value, key) => {
      if (typeof value === "string") params[key] = value
    })

    const twilioSignature = request.headers.get("x-twilio-signature")
    const valid = twilio.validateRequest(
      authToken,
      twilioSignature || "",
      request.url,
      params
    )

    if (!valid) {
      return NextResponse.json({ error: "Invalid signature" }, { status: 403 })
    }

    const from = formData.get("From")
    const body = formData.get("Body")

    if (typeof from !== "string" || typeof body !== "string") {
      return NextResponse.json(
        { error: "Invalid message format" },
        { status: 400 }
      )
    }

    console.log(`Received SMS from ${from}`)

    return new NextResponse(
      '<?xml version="1.0" encoding="UTF-8"?><Response></Response>',
      { headers: { "Content-Type": "text/xml" } }
    )
  } catch (error) {
    console.error("Error handling SMS:", error)
    return NextResponse.json(
      { error: "Failed to process SMS" },
      { status: 500 }
    )
  }
}
