import prisma from "@/lib/prismadb"
import { NextResponse } from "next/server"
import { requireRole } from "@/lib/api/authz"
import { changeStaff } from "@/lib/api/staff"
import { inspectStaffConversation } from "@/lib/twilio/staff"

export async function POST(request: Request) {
  return changeStaff(request)
}

export async function GET(request: Request) {
  const role = await requireRole(["admin", "supervisor"])
  if (!role.ok) return role.response
  try {
    if (new URL(request.url).searchParams.get("whatsapp") === "check") {
      return NextResponse.json(await inspectStaffConversation())
    }
    return NextResponse.json(await prisma.staff.findMany({ omit: { greetingSid: true } }))
  } catch {
    return NextResponse.json({ error: "Could not load staff or WhatsApp status." }, { status: 503 })
  }
}
