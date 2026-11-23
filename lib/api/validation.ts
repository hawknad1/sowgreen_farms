import { NextResponse } from "next/server"
import { z } from "zod"

export async function parseJsonWithSchema<TSchema extends z.ZodTypeAny>(
  req: Request,
  schema: TSchema,
) {
  let json: unknown
  try {
    json = await req.json()
  } catch {
    return {
      ok: false as const,
      response: NextResponse.json({ error: "Invalid JSON body" }, { status: 400 }),
    }
  }

  const parsed = schema.safeParse(json)
  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message ?? "Invalid input"
    return {
      ok: false as const,
      response: NextResponse.json({ error: message }, { status: 400 }),
    }
  }

  return {
    ok: true as const,
    data: parsed.data,
  }
}

export function normalizeOptionalString(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : undefined
}
