"use client"

import type { OrderHistoryItem } from "@/types/order-history"
import type { CustomerOrderDetail } from "@/types/customer-order-detail"
import PaystackButton, {
  PaystackTransaction,
} from "@/components/paystackButton"
import React, { useRef, useState } from "react"
import toast from "react-hot-toast"
import { useRouter } from "next/navigation"
import { Loader2 } from "lucide-react"

interface OrderProps {
  order: CustomerOrderDetail | OrderHistoryItem
  publicKey: string
  disablePayNow?: boolean
}

const PaystackPayNow = ({
  order,
  publicKey,
  disablePayNow,
}: OrderProps) => {
  const router = useRouter()
  const [isProcessing, setIsProcessing] = useState(false)
  const [isPaid, setIsPaid] = useState(order.paymentAction === "paid")
  const reference = useRef(
    `SG-${order.orderNumber}-${Date.now().toString(36)}`,
  ).current

  const handlePaystackSuccessAction = async (
    reference: PaystackTransaction,
    orderId: string,
  ) => {
    try {
      const payRes = await fetch(`/api/orders/${orderId}/payment`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reference: reference.reference }),
      })

      if (!payRes.ok) {
        const payload = await payRes.json().catch(() => ({}))
        throw new Error(
          payload.error || payload.message || "Transaction verification failed",
        )
      }

      setIsPaid(true)
      toast.success("Payment was successful!")
      router.refresh()
    } catch (error) {
      setIsProcessing(false)
      toast.error(
        error instanceof Error
          ? error.message
          : "Failed to update payment status",
      )
    }
  }

  const generatePaystackConfig = (
    order: CustomerOrderDetail | OrderHistoryItem,
  ) => ({
    reference,
    email: order?.shippingAddress?.email || "",
    amount: Math.round(Math.max(0, order?.updatedOrderTotal ?? 0) * 100),
    currency: "GHS",
    metadata: {
      custom_fields: [
        {
          display_name: "Name",
          variable_name: "name",
          value: order.shippingAddress?.name || "N/A",
        },
        {
          display_name: "Phone",
          variable_name: "phone",
          value: order.shippingAddress?.phone || "N/A",
        },
      ],
    },
    publicKey,
    text: "Pay now",
    onSuccess: (reference: PaystackTransaction) =>
      handlePaystackSuccessAction(reference, order.id),
    onInitiated: () => setIsProcessing(true),
    onClose: () => setIsProcessing(false),
    onError: (error: Error) => {
      setIsProcessing(false)
      toast.error(error.message)
    },
  })

  return (
    <>
      {order?.paymentMode === "cash" &&
      order?.paymentAction === "pending" &&
      order?.status === "confirmed" &&
      !isPaid ? (
        <PaystackButton
          {...generatePaystackConfig(order)}
          disabled={
            disablePayNow ||
            isProcessing ||
            (order.updatedOrderTotal ?? 0) <= 0
          }
          className={`bg-green-700 text-white w-full font-semibold px-4 py-2 rounded-lg hover:bg-green-600 transition
        `}
        >
          {isProcessing ? (
            <span className="flex items-center justify-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin" />
              Verifying payment…
            </span>
          ) : (
            "Pay now"
          )}
        </PaystackButton>
      ) : isPaid || order?.paymentAction === "paid" ? (
        <p className="bg-emerald-500/15 text-emerald-500 text-base font-medium w-fit flex items-center px-4 rounded-md">
          Paid
        </p>
      ) : (
        <p className="text-red-500 bg-red-500/15 text-base font-medium flex items-center px-4 rounded-md w-fit">
          Pending
        </p>
      )}
    </>
  )
}

export default PaystackPayNow
