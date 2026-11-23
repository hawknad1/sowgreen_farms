type SafeTwilioError = {
  name: string
  message: string
  code?: string | number
  status?: number
}

export function toSafeTwilioError(error: unknown): SafeTwilioError {
  if (typeof error !== "object" || error === null) {
    return { name: "TwilioError", message: "Unknown messaging error" }
  }

  const candidate = error as {
    name?: unknown
    message?: unknown
    code?: unknown
    status?: unknown
  }
  return {
    name: typeof candidate.name === "string" ? candidate.name : "TwilioError",
    message:
      typeof candidate.message === "string"
        ? candidate.message
        : "Unknown messaging error",
    ...(typeof candidate.code === "string" ||
    typeof candidate.code === "number"
      ? { code: candidate.code }
      : {}),
    ...(typeof candidate.status === "number"
      ? { status: candidate.status }
      : {}),
  }
}

export function logTwilioError(context: string, error: unknown) {
  console.error(context, toSafeTwilioError(error))
}
