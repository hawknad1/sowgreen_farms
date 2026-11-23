import axios from "axios"
import { requireRole } from "@/lib/api/authz"
import { parseJsonWithSchema } from "@/lib/api/validation"
import { NextResponse } from "next/server"
import { z } from "zod"

const chargeBodySchema = z.object({
  amount: z.number().int().positive("amount must be a positive integer"),
  email: z.string().email("Invalid email"),
  currency: z.string().min(3).max(3).default("GHS"),
  mobile_money: z.object({
    phone: z.string().min(7, "phone is required"),
    provider: z.enum(["mtn", "airtel", "vod"]),
  }),
})

export async function POST(req: Request) {
  try {
    const roleResult = await requireRole(["admin", "supervisor"])
    if (!roleResult.ok) return roleResult.response

    const parsed = await parseJsonWithSchema(req, chargeBodySchema)
    if (!parsed.ok) return parsed.response
    const body = parsed.data

    if (!process.env.SECRET_KEY) {
      return NextResponse.json(
        { error: "Payment gateway is not configured" },
        { status: 503 }
      )
    }

    const response = await axios.post("https://api.paystack.co/charge", body, {
      headers: {
        Authorization: `Bearer ${process.env.SECRET_KEY}`,
        "Content-Type": "application/json",
      },
    })

    return NextResponse.json(response.data, { status: response.status })
  } catch (error: any) {
    const status = Number(error?.response?.status) || 500
    return NextResponse.json(
      { error: error?.response?.data?.message ?? error.message },
      { status }
    )
  }
}
