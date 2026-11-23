import { NextRequest, NextResponse } from "next/server"

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ reference: string }> },
) {
  const url = new URL(req.url)
  const fromQuery = url.searchParams.get("reference")?.trim()
  const fromPath = ((await context.params).reference || "").trim()
  const reference = fromQuery || fromPath || null

  if (!reference) {
    return NextResponse.json(
      {
        message:
          "Reference is missing (query ?reference= or path /api/verify/{reference})",
      },
      { status: 400 },
    )
  }

  const secretKey =
    process.env.PAYSTACK_SECRET_KEY || process.env.PAYSTACK_SECRET_LIVE_KEY
  if (!secretKey) {
    return NextResponse.json(
      { message: "Payment verification is not configured" },
      { status: 503 },
    )
  }

  const apiUrl = `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`
  const options = {
    method: "GET",
    headers: {
      Authorization: `Bearer ${secretKey}`,
      "Content-Type": "application/json",
    },
  }

  try {
    const response = await fetch(apiUrl, options)

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`)
    }

    const data = await response.json()
    return NextResponse.json(data, { status: 200 })
  } catch (error) {
    console.error(error)
    return NextResponse.json({ message: "Server error" }, { status: 500 })
  }
}
