"use client"
import { Order } from "@/types"
import React, { useEffect, useState } from "react"
import dynamic from "next/dynamic"

const InTransitOrderTable = dynamic(() => import("./inTransitOrderTable"), {
  ssr: false,
  loading: () => <div className="p-6">Loading in-transit orders…</div>,
})

const InTransitPage = () => {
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
    <div>
      <InTransitOrderTable order={order} loading={loading} />
    </div>
  )
}

export default InTransitPage
