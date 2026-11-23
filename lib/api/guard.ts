import { NextResponse } from "next/server"

export function unauthorized(message = "Unauthorized") {
  return NextResponse.json({ error: message }, { status: 401 })
}

export function forbidden(message = "Forbidden") {
  return NextResponse.json({ error: message }, { status: 403 })
}

export function tooManyRequests(message = "Too many requests", retryAfterSeconds?: number) {
  const response = NextResponse.json({ error: message }, { status: 429 })
  if (retryAfterSeconds && retryAfterSeconds > 0) {
    response.headers.set("Retry-After", String(retryAfterSeconds))
  }
  return response
}
