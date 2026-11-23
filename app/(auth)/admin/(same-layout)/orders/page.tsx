"use client"
import { Order } from "@/types"
import React, { useEffect, useState } from "react"
import dynamic from "next/dynamic"

const OrdersDataTable = dynamic(
  () => import("@/components/admin/orders/OrdersDataTable"),
  {
    ssr: false,
    loading: () => <div className="p-6">Loading orders…</div>,
  },
)

const AdminOrders = () => {
  const [order, setOrder] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function getOrderDetail() {
      try {
        const res = await fetch(`/api/orders`, {
          method: "GET",
          cache: "no-store",
        })

        if (res.ok) {
          const orderDetail = await res.json()
          setOrder(orderDetail)
          setLoading(false)
        }
      } catch (error) {
        console.log(error)
      }
    }
    getOrderDetail()
  }, [])

  return (
    <div className="h-screen overflow-scroll scrollbar-none px-3">
      <OrdersDataTable order={order} loading={loading} />
    </div>
  )
}

export default AdminOrders
