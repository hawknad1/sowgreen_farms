import { NextResponse } from "next/server"

/**
 * Legacy endpoint — registration is handled by POST /api/auth/register.
 */
export async function POST() {
  return NextResponse.json(
    {
      message:
        "This endpoint is disabled. Use POST /api/auth/register with validated credentials.",
    },
    { status: 410 }
  )
}
