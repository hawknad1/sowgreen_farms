import { requireRole } from "@/lib/api/authz"
import { parseJsonWithSchema } from "@/lib/api/validation"
import twilioClient from "@/lib/twilio/twilio"
import { NextResponse } from "next/server"
import { z } from "zod"

const whatsappNumber = process.env.TWILIO_WHATSAPP_SENDER
const directMessageSchema = z.object({
  to: z.string().min(7, "Recipient phone is required"),
  message: z.string().min(1, "Message is required").max(2000, "Message is too long"),
})

function normalizeWhatsappTo(raw: string) {
  const trimmed = raw.trim()
  if (trimmed.startsWith("whatsapp:")) {
    return trimmed
  }
  return `whatsapp:${trimmed}`
}

export async function POST(req: Request) {
  try {
    const roleResult = await requireRole(["admin", "supervisor"])
    if (!roleResult.ok) return roleResult.response

    if (!twilioClient || !whatsappNumber) {
      return NextResponse.json(
        { error: "WhatsApp messaging is not configured" },
        { status: 503 }
      )
    }

    const parsed = await parseJsonWithSchema(req, directMessageSchema)
    if (!parsed.ok) return parsed.response
    const { to, message } = parsed.data

    const whatsappMessage = await twilioClient.messages.create({
      body: message,
      from: `whatsapp:${whatsappNumber}`,
      to: normalizeWhatsappTo(to),
    })

    return NextResponse.json({
      success: true,
      sid: whatsappMessage.sid,
    })
  } catch (error: any) {
    console.error("Twilio Error:", error)
    return NextResponse.json(
      { error: "Failed to send message", details: error.message },
      { status: 500 }
    )
  }
}
