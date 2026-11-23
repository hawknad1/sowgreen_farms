import twilioClient from "@/lib/twilio/twilio"
import { requireRole } from "@/lib/api/authz"

export const dynamic = "force-dynamic"

export async function GET() {
  try {
    const roleResult = await requireRole(["admin", "supervisor"])
    if (!roleResult.ok) return roleResult.response

    if (!twilioClient) {
      return Response.json(
        { error: "Twilio is not configured" },
        { status: 503 }
      )
    }

    const conversations =
      await twilioClient.conversations.v1.conversations.list()

    const result = conversations.map((conv) => ({
      sid: conv.sid,
      friendlyName: conv.friendlyName,
      dateCreated: conv.dateCreated,
    }))

    return Response.json({ conversations: result }, { status: 200 })
  } catch (error) {
    console.error("Failed to list conversations:", error)
    return Response.json(
      { error: "Error fetching conversations" },
      { status: 500 }
    )
  }
}
