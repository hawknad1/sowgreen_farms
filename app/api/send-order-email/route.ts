import OrderConfirmationEmail from "@/emails/OrderConfirmationEmail"
import type { Order as EmailOrder } from "@/emails/OrderConfirmationEmail"
import { parseJsonWithSchema } from "@/lib/api/validation"
import { createResendClient } from "@/lib/mail"
import { NextResponse } from "next/server"
import { z } from "zod"
import React from "react"

const bodySchema = z.object({
  order: z.object({
    shippingAddress: z.object({
      email: z.string().email().optional(),
      name: z.string().optional(),
    }).passthrough(),
    products: z.array(z.any()).min(1),
    orderNumber: z.string().optional(),
  }).passthrough(),
})

export async function POST(request: Request) {
  try {
    const parsed = await parseJsonWithSchema(request, bodySchema)
    if (!parsed.ok) return parsed.response
    const { order } = parsed.data

    const resend = createResendClient()
    if (!resend) {
      return NextResponse.json(
        { error: "Email service is not configured" },
        { status: 503 }
      )
    }

    const { data, error } = await resend.emails.send({
      from: "Sowgreen Organic <onboarding@resend.dev>",
      to: ["tech@zoroastique.com"],
      subject: "Order Confirmation",
      react: React.createElement(OrderConfirmationEmail, {
        order: order as unknown as EmailOrder,
      }),
    })

    if (error) {
      console.error("Email sending error:", error)
      return NextResponse.json({ error }, { status: 500 })
    }

    return NextResponse.json(data, { status: 200 })
  } catch (error) {
    console.error("API Error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
