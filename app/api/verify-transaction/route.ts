import { parseJsonWithSchema } from "@/lib/api/validation"
import { NextResponse } from "next/server"
import { z } from "zod"
import { paymentMatches, verifyPaystackReference } from "@/lib/paystack"
import { requireUser } from "@/lib/api/authz"

const verifyTransactionSchema = z.object({
  reference: z.string().min(1, "Reference is required"),
  expectedAmount: z.number().positive(),
})

export async function POST(request: Request) {
  try {
    const userResult = await requireUser()
    if (!userResult.ok) return userResult.response

    const parsed = await parseJsonWithSchema(request, verifyTransactionSchema)
    if (!parsed.ok) return parsed.response
    const { reference, expectedAmount } = parsed.data

    if (reference === "cash-on-delivery") {
      // Handle non-Paystack transactions
      return NextResponse.json({
        status: "success",
        paymentMode: "cash",
        cardType: null,
        last4Digits: null,
      })
    }

    const transaction = await verifyPaystackReference(reference)
    if (paymentMatches({
      transaction,
      expectedAmount,
      expectedEmail: userResult.email,
    })) {
      return NextResponse.json({
        status: "success",
        paymentMode: transaction.channel,
        cardType: transaction.cardType,
        last4Digits: transaction.last4Digits,
      })
    } else {
      return NextResponse.json(
        { error: "Failed to verify transaction" },
        { status: 400 },
      )
    }
  } catch (error) {
    console.error("Error verifying transaction:", error)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    )
  }
}
