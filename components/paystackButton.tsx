"use client"

import { ReactNode, useState } from "react"
import { toPaystackError } from "@/lib/paystack-client-error"

export type PaystackTransaction = {
  reference: string
  status?: string
  [key: string]: unknown
}

export interface PaystackButtonProps {
  publicKey: string
  email: string
  amount: number
  currency?: string
  reference?: string
  firstname?: string
  metadata?: Record<string, unknown>
  text?: string
  className?: string
  children?: ReactNode
  disabled?: boolean
  onInitiated?: () => void
  onSuccess?: (transaction: PaystackTransaction) => void | Promise<void>
  onClose?: () => void
  onError?: (error: Error) => void
}

const PaystackButton = ({
  publicKey,
  email,
  amount,
  currency = "GHS",
  reference,
  firstname,
  metadata,
  text,
  className,
  children,
  disabled = false,
  onInitiated,
  onSuccess,
  onClose,
  onError,
}: PaystackButtonProps) => {
  const [isOpening, setIsOpening] = useState(false)

  const handleClick = async () => {
    if (disabled || isOpening) return

    if (!/^pk_(test|live)_/.test(publicKey)) {
      onError?.(new Error("Payment provider is not configured correctly"))
      return
    }
    if (!email) {
      onError?.(new Error("This order does not have a customer email address"))
      return
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      onError?.(new Error("This order does not have a valid amount due"))
      return
    }

    setIsOpening(true)
    onInitiated?.()
    try {
      const { default: Paystack } = await import("@paystack/inline-js")
      const popup = new Paystack()

      popup.newTransaction({
        key: publicKey,
        email,
        amount: Math.round(amount),
        currency,
        ...(reference ? { reference } : {}),
        ...(firstname ? { firstName: firstname } : {}),
        ...(metadata ? { metadata } : {}),
        onSuccess: (transaction) => void onSuccess?.(transaction),
        onCancel: () => onClose?.(),
        onError: (error) => onError?.(toPaystackError(error)),
      })
    } catch (error) {
      onError?.(toPaystackError(error))
    } finally {
      setIsOpening(false)
    }
  }

  return (
    <button
      type="button"
      className={className}
      onClick={handleClick}
      disabled={disabled || isOpening}
      aria-busy={isOpening}
    >
      {isOpening ? "Opening payment…" : children || text || "Pay now"}
    </button>
  )
}

export { PaystackButton }
export default PaystackButton
