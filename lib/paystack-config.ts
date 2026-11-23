import "server-only"

function configured(value: string | undefined) {
  const trimmed = value?.trim()
  return trimmed || ""
}

export function getPaystackPublicKey() {
  const explicit = configured(process.env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY)
  if (explicit) return explicit

  const test = configured(process.env.PAYSTACK_PUBLIC_TEST_KEY)
  const live = configured(process.env.PAYSTACK_PUBLIC_LIVE_KEY)
  return process.env.NODE_ENV === "production" ? live || test : test || live
}

