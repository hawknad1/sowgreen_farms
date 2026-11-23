"use client"
import React, { useEffect, useState } from "react"
import { useForm } from "react-hook-form"
import { z } from "zod"
import { zodResolver } from "@hookform/resolvers/zod"
import { toast } from "react-hot-toast"
import { Button } from "@/components/ui/button"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Order, OrderStatus } from "@/types"
import { UpdateStatusSchema } from "@/schemas"
import {
  sendCustomerNoteGroup,
  sendOrderConfirmation,
  sendOrderConfirmationGroup,
  sendPickupOrderConfirmation,
  sendPickupOrderConfirmationGroup,
} from "@/lib/actions/sendWhatsappMessage"
import { useDispatchRidersStore } from "@/store"
import { status } from "@/constants"
import { deductBalance } from "@/lib/actions/deductBalance"
import { getUser } from "@/lib/actions/getUser"
import { useRouter } from "next/navigation"

interface StatusUpdateFormProps {
  orders: Order
  closeModal: () => void
}

export type UserData = {
  user: {
    id: string
    name?: string
    email?: string
    balance?: number
    role: string
    image?: string | null
    createdAt: string
    updatedAt: string
    emailVerified?: string | null
    phone?: string | null
  }
}

const StatusUpdateForm: React.FC<StatusUpdateFormProps> = ({
  orders,
  closeModal,
}) => {
  const router = useRouter()
  const [orderStatus, setOrderStatus] = useState(orders.status)
  const [isSaving, setIsSaving] = useState(false)
  const [userData, setUserData] = useState<UserData | null>(null)
  const [loading, setLoading] = useState(false)

  const { dispatchRiders, fetchDispatchRiders } = useDispatchRidersStore()

  const filteredDispatchRider = dispatchRiders.filter(
    (user) => user.jobTitle === "dispatch rider"
  )

  const email = orders?.shippingAddress?.email

  useEffect(() => {
    const fetchUser = async () => {
      if (!email) return

      setLoading(true) // Start loading

      const data = await getUser(email)
      if (data) setUserData(data)

      setLoading(false) // Done loading
    }

    fetchUser()
  }, [email])

  const balance = userData?.user?.balance

  const safeBalance =
    typeof balance === "number" && Number.isFinite(balance) ? balance : 0
  const { updatedBalance } = deductBalance(
    safeBalance,
    (orders?.total ?? 0) + (orders?.deliveryFee ?? 0)
  )
  const safeUpdatedBalance =
    typeof updatedBalance === "number" && Number.isFinite(updatedBalance)
      ? updatedBalance
      : undefined

  const form = useForm<z.infer<typeof UpdateStatusSchema>>({
    resolver: zodResolver(UpdateStatusSchema),
    defaultValues: {
      ...orders,
      dispatchRider: orders.dispatchRider
        ? `${orders.dispatchRider.fullName}` // Join first name and last name
        : "",
    },
  })

  useEffect(() => {
    fetchDispatchRiders()
  }, [fetchDispatchRiders])

  const updateOrder = async (values: z.infer<typeof UpdateStatusSchema>) => {
    setIsSaving(true)
    let notificationFailures = 0
    try {
      // 1. Prepare dispatch rider data
      const dispatchRider = dispatchRiders.find(
        (rider) => `${rider.fullName}` === values.dispatchRider
      )

      const dispatchRiderId = dispatchRider?.id
      const dispatchRiderData = dispatchRider
        ? {
            id: dispatchRider.id,
            fullName: dispatchRider.fullName,
            phone: dispatchRider.phone,
          }
        : undefined

      const isAutoPay =
        values.status === "confirmed" &&
        orders.updatedOrderTotal === 0 &&
        orders.paymentAction !== "paid"

      const paymentAction = isAutoPay ? "paid" : orders.paymentAction

      // 2. Update the order
      const response = await fetch(`/api/orders/${orders.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...values,
          dispatchRider: dispatchRiderData,
          ...(safeUpdatedBalance !== undefined
            ? { updatedBalance: safeUpdatedBalance }
            : {}),
          dispatchRiderId,
          ...(paymentAction !== orders.paymentAction && { paymentAction }),
        }),
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.message || "Failed to update order")
      }

      // Refetch the committed order with its related records for notifications.
      const updatedOrderResponse = await fetch(`/api/orders/${orders.id}`)
      if (!updatedOrderResponse.ok) {
        throw new Error("Failed to fetch updated order")
      }
      const updatedOrder = await updatedOrderResponse.json()

      if (
        updatedOrder.status === "confirmed" &&
        orders.status !== "confirmed"
      ) {
        const isHomeDelivery =
          updatedOrder.shippingAddress?.deliveryMethod?.includes(
            "Home Delivery"
          )
        const notificationPromises = isHomeDelivery
          ? [
              sendOrderConfirmation(updatedOrder),
              sendOrderConfirmationGroup(updatedOrder),
              sendCustomerNoteGroup(updatedOrder),
            ]
          : [
              sendPickupOrderConfirmation(updatedOrder),
              sendPickupOrderConfirmationGroup(updatedOrder),
              sendCustomerNoteGroup(updatedOrder),
            ]

        const notificationResults = await Promise.allSettled(
          notificationPromises
        )
        notificationFailures = notificationResults.filter(
          (result) => result.status === "rejected"
        ).length
        if (notificationFailures > 0) {
          console.warn(
            `${notificationFailures} order notification(s) could not be sent`
          )
        }
      }

      closeModal()
      toast.success("Order status updated successfully!")
      if (notificationFailures > 0) {
        toast(
          `Order updated, but ${notificationFailures} WhatsApp notification(s) could not be sent.`,
          { icon: "⚠️" }
        )
      }
      router.refresh()
    } catch (error: any) {
      console.error("Order update error:", error)
      toast.error(`Error: ${error.message || "Failed to update order"}`)
    } finally {
      setIsSaving(false)
    }
  }

  const onSubmit = (values: z.infer<typeof UpdateStatusSchema>) => {
    updateOrder(values)
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
        <div className="flex w-full gap-2">
          {/* Order Status Field */}
          <FormField
            control={form.control}
            name="status"
            render={({ field }) => (
              <FormItem className="w-full">
                <FormLabel>Order Status</FormLabel>
                <Select
                  onValueChange={(value: OrderStatus) => {
                    field.onChange(value)
                    setOrderStatus(value)
                  }}
                  defaultValue={field.value}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select Status" />
                  </SelectTrigger>
                  <SelectContent>
                    {status.map(({ title, value }) => (
                      <SelectItem key={value} value={value}>
                        {title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />

          {/* Dispatch Rider Field */}
          <FormField
            control={form.control}
            name="dispatchRider"
            render={({ field }) => (
              <FormItem className="w-full">
                <FormLabel>Dispatch Rider</FormLabel>
                <Select
                  onValueChange={field.onChange}
                  defaultValue={
                    typeof field.value === "string" ? field.value : ""
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select Rider" />
                  </SelectTrigger>
                  <SelectContent>
                    {filteredDispatchRider.map((rider) => (
                      <SelectItem key={rider.id} value={`${rider.fullName}`}>
                        {rider.fullName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <Button
          variant="sowgreen"
          type="submit"
          className="w-full"
          disabled={isSaving}
        >
          {isSaving ? (
            <span className="loading loading-infinity loading-md"></span>
          ) : (
            "Save Changes"
          )}
        </Button>
      </form>
    </Form>
  )
}

export default StatusUpdateForm
