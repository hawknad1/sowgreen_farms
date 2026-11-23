"use client"

import React, { useState } from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { toast } from "react-hot-toast"
import type { CustomerOrderDetail } from "@/types/customer-order-detail"
import { useRouter } from "next/navigation"

interface Props {
  order: CustomerOrderDetail
  children?: React.ReactNode
  className?: string
}

const CancelCustomerOrderDialog = ({ order, className }: Props) => {
  const router = useRouter()
  const [isCancelling, setIsCancelling] = useState(false)
  const [isOpen, setIsOpen] = useState(false)

  const handleCancel = async () => {
    setIsCancelling(true)
    try {
      const res = await fetch(`/api/orders/${order.id}/cancel`, {
        method: "POST",
      })

      if (!res.ok) {
        const errorData = await res.json()
        throw new Error(
          errorData.message || `Failed to cancel order. Status: ${res.status}`
        )
      }
      setIsOpen(false)
      toast.success("Order cancelled successfully")
      router.refresh()
    } catch (error: unknown) {
      toast.error(
        error instanceof Error ? error.message : "Error cancelling order.",
      )
      console.error("Cancel order error:", error)
    } finally {
      setIsCancelling(false)
    }
  }

  const buttonDisabled =
    order.status !== "processing" || order.paymentAction === "paid"

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button
          disabled={buttonDisabled}
          variant="destructive"
          className={`w-full border border-neutral-200 text-xs font-semibold shadow-sm hover:bg-red-600 lg:text-sm ${className ?? ""}`}
        >
          Cancel
        </Button>
      </DialogTrigger>

      <DialogContent className="h-fit max-w-md rounded-lg">
            <DialogHeader>
              <DialogTitle>{`Cancel order ${order.orderNumber}`}</DialogTitle>
              <DialogDescription>
                Are you sure you want to cancel this order?
              </DialogDescription>
            </DialogHeader>
            <DialogFooter className="flex flex-col gap-y-3 md:inline-flex">
              <Button variant="outline" onClick={() => setIsOpen(false)}>
                Keep order
              </Button>
              <Button
                variant="destructive"
                onClick={handleCancel}
                disabled={isCancelling}
              >
                {isCancelling ? (
                  <span className="loading loading-spinner loading-md"></span>
                ) : (
                  "Confirm"
                )}
              </Button>
            </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export default CancelCustomerOrderDialog
