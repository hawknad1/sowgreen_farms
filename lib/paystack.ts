type PaystackVerification = {
  reference: string
  status: string
  amount: number
  currency: string
  customerEmail?: string
  channel?: string
  cardType?: string | null
  last4Digits?: string | null
}

function getPaystackSecretKey() {
  const explicit = process.env.PAYSTACK_SECRET_KEY?.trim()
  if (explicit) return explicit

  const test = process.env.PAYSTACK_SECRET_TEST_KEY?.trim() ?? ""
  const live = process.env.PAYSTACK_SECRET_LIVE_KEY?.trim() ?? ""
  return process.env.NODE_ENV === "production" ? live || test : test || live
}

export async function verifyPaystackReference(
  reference: string
): Promise<PaystackVerification> {
  const secretKey = getPaystackSecretKey()

  if (!secretKey) {
    throw new Error("Payment verification is not configured")
  }

  const response = await fetch(
    `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
    {
      method: "GET",
      headers: { Authorization: `Bearer ${secretKey}` },
      cache: "no-store",
    }
  )

  if (!response.ok) {
    throw new Error(`Payment provider returned ${response.status}`)
  }

  const payload = await response.json()
  const transaction = payload?.data
  if (!payload?.status || !transaction?.reference) {
    throw new Error("Payment reference could not be verified")
  }

  return {
    reference: transaction.reference,
    status: transaction.status,
    amount: transaction.amount,
    currency: transaction.currency,
    customerEmail: transaction.customer?.email,
    channel: transaction.channel,
    cardType: transaction.authorization?.card_type ?? null,
    last4Digits: transaction.authorization?.last4 ?? null,
  }
}

export function paymentMatches(params: {
  transaction: PaystackVerification
  expectedAmount: number
  expectedEmail: string
  expectedCurrency?: string
}) {
  const { transaction, expectedAmount, expectedEmail, expectedCurrency = "GHS" } = params
  return (
    transaction.status === "success" &&
    transaction.amount === Math.round(expectedAmount * 100) &&
    transaction.currency === expectedCurrency &&
    transaction.customerEmail?.toLowerCase() === expectedEmail.toLowerCase()
  )
}

