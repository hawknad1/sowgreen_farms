"use client"

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import type { Order } from "@/types"
import DeliveredOrderTable from "./DeliveredOrderTable"
import DeliveredOrdersLoading from "./loading"

export default function DeliveredPage() {
  const [orders, setOrders] = useState<Order[] | null>(null)
  const [hasError, setHasError] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    async function loadOrders() {
      try {
        const response = await fetch("/api/orders?status=delivered", {
          cache: "no-store",
          signal: controller.signal,
        })
        if (!response.ok) throw new Error("Unable to load delivered orders")
        const data: Order[] = await response.json()
        if (!controller.signal.aborted) setOrders(data)
      } catch {
        if (!controller.signal.aborted) setHasError(true)
      }
    }

    void loadOrders()
    return () => controller.abort()
  }, [attempt])

  if (hasError) {
    return (
      <div className="space-y-3 p-6">
        <p role="alert">Could not load delivered orders.</p>
        <Button variant="outline" onClick={() => {
          setHasError(false)
          setAttempt((value) => value + 1)
        }}>
          Retry
        </Button>
      </div>
    )
  }

  return orders ? <DeliveredOrderTable order={orders} /> : <DeliveredOrdersLoading />
}
