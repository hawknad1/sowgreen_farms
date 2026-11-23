type PaystackErrorShape = {
  message?: unknown
  error?: unknown
  data?: unknown
  issues?: unknown
}

function messageFrom(value: unknown, depth = 0): string {
  if (depth > 2 || value == null) return ""
  if (typeof value === "string") return value.trim()
  if (value instanceof Error) return value.message.trim()
  if (typeof value !== "object") return ""

  const candidate = value as PaystackErrorShape
  const issueMessage = Array.isArray(candidate.issues)
    ? candidate.issues
        .map((issue) => messageFrom(issue, depth + 1))
        .filter(Boolean)
        .join("; ")
    : ""
  return (
    [messageFrom(candidate.message, depth + 1), issueMessage]
      .filter(Boolean)
      .join(": ") ||
    messageFrom(candidate.error, depth + 1) ||
    messageFrom(candidate.data, depth + 1)
  )
}

export function toPaystackError(
  value: unknown,
  fallback = "Unable to connect to Paystack. Check your connection and try again.",
) {
  return new Error(messageFrom(value) || fallback)
}
