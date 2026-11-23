import { auth } from "@/auth"
import prisma from "@/lib/prismadb"
import { NextResponse } from "next/server"
import twilio from "twilio"

function isAuthorized(req: Request): boolean {
  const key = req.headers.get("x-internal-api-key")
  return (
    !!process.env.INTERNAL_API_KEY &&
    key === process.env.INTERNAL_API_KEY
  )
}

export async function POST(req: Request) {
  const accountSid = process.env.TWILIO_ACCOUNT_SID
  const authToken = process.env.TWILIO_AUTH_TOKEN
  const fromNumber =
    process.env.TWILIO_SMS_FROM || process.env.TWILIO_PHONE_NUMBER

  if (!accountSid || !authToken || !fromNumber) {
    return NextResponse.json(
      { error: "SMS service is not configured" },
      { status: 503 }
    )
  }

  const internalOk = isAuthorized(req)
  let staffOk = false

  if (!internalOk) {
    const session = await auth()
    if (session?.user?.email) {
      const user = await prisma.user.findUnique({
        where: { email: session.user.email },
      })
      staffOk =
        user?.role === "admin" || user?.role === "supervisor"
    }
  }

  if (!internalOk && !staffOk) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const client = twilio(accountSid, authToken)

  try {
    const { message, to } = await req.json()

    if (typeof message !== "string" || typeof to !== "string") {
      return NextResponse.json(
        { error: "message and to must be strings" },
        { status: 400 }
      )
    }

    const formattedTo = to.startsWith("+233")
      ? to
      : to.startsWith("0")
        ? `+233${to.substring(1)}`
        : `+233${to}`

    const messageResponse = await client.messages.create({
      body: message,
      from: fromNumber,
      to: formattedTo,
      ...(process.env.TWILIO_SMS_STATUS_CALLBACK_URL && {
        statusCallback: process.env.TWILIO_SMS_STATUS_CALLBACK_URL,
      }),
      validityPeriod: 14400,
    })

    return NextResponse.json({
      success: true,
      sid: messageResponse.sid,
      status: messageResponse.status,
      to: formattedTo,
    })
  } catch (error) {
    console.error("Twilio SMS error:", error)

    return NextResponse.json(
      {
        success: false,
        error: "Delivery failed",
      },
      { status: 500 }
    )
  }
}
