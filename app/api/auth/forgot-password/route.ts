import { requestAccountEmail } from "@/lib/auth-email-request"

export async function POST(request: Request) {
  return requestAccountEmail(request, "reset")
}
