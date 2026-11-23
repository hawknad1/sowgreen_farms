import { NextResponse } from "next/server"

/**
 * Debug-only helper for Twilio template map env. Never expose parsed secrets publicly.
 */
export async function GET() {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Not found" }, { status: 404 })
  }

  const encoded = process.env.TWILIO_TEMPLATE_MAP_BASE64
  let parsedOk = false
  let keyCount: number | null = null

  try {
    if (encoded) {
      const json = Buffer.from(encoded, "base64").toString("utf-8")
      const parsed: unknown = JSON.parse(json)
      parsedOk = true
      if (
        typeof parsed === "object" &&
        parsed !== null &&
        !Array.isArray(parsed)
      ) {
        keyCount = Object.keys(parsed).length
      }
    }
  } catch {
    parsedOk = false
    keyCount = null
  }

  console.info("[test-env] Twilio template map", {
    envSet: Boolean(encoded),
    parsedOk,
    keyCount,
  })

  return NextResponse.json(
    {
      exists: parsedOk,
      keyCount,
      hint: encoded ? "TWILIO_TEMPLATE_MAP_BASE64 decodes to valid JSON" : "env not set",
    },
      { status: 200 }
  )
}
