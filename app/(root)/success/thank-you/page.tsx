"use client"

import Image from "next/image"
import Link from "next/link"
import { useEffect, useMemo, useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import OrderConfirmSkeleton from "@/components/skeletons/OrderConfirmSkeleton"
import { formatCurrency } from "@/lib/utils"
import { useOrderDataStore } from "@/store"
import { CircleCheckBigIcon } from "lucide-react"
import { OrderInfo } from "./OrderInfo"
import { ShippingAddress } from "./ShippingAddress"

const ThankYouPage = () => {
  const ordersData = useOrderDataStore((state) => state.ordersData)
  const [hasHydrated, setHasHydrated] = useState(
    useOrderDataStore.persist.hasHydrated(),
  )

  useEffect(() => {
    const unsubscribe = useOrderDataStore.persist.onFinishHydration(() => {
      setHasHydrated(true)
    })
    setHasHydrated(useOrderDataStore.persist.hasHydrated())
    return unsubscribe
  }, [])

  const deliveryMethodLabel = useMemo(() => {
    const method = ordersData?.shippingAddress?.deliveryMethod?.trim()
    if (!method) return "Not specified"
    if (method.toLowerCase().startsWith("home delivery")) {
      return ordersData.deliveryDate
        ? `Home Delivery - ${ordersData.deliveryDate}`
        : "Home Delivery"
    }
    return ordersData.deliveryDate
      ? `Pick up - ${method} - ${ordersData.deliveryDate}`
      : `Pick up - ${method}`
  }, [ordersData])

  if (!hasHydrated) return <OrderConfirmSkeleton />

  if (!ordersData) {
    return (
      <main className="min-h-[70vh] bg-gray-50 px-4 py-16">
        <Card className="mx-auto max-w-lg text-center">
          <CardHeader>
            <CardTitle>No recent order receipt found</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-gray-600">
              Your completed orders remain available in your order history.
            </p>
            <Button asChild variant="sowgreen">
              <Link href="/account/order-history">View order history</Link>
            </Button>
          </CardContent>
        </Card>
      </main>
    )
  }

  const {
    orderNumber,
    shippingAddress,
    products = [],
    subtotal = 0,
    deliveryFee = 0,
    specialNotes,
    updatedOrderTotal = subtotal + deliveryFee,
    balanceDeducted = 0,
    creditAppliedTotal = 0,
    createdAt,
  } = ordersData
  const grandTotal = subtotal + deliveryFee

  return (
    <main className="min-h-screen bg-gray-50 px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="mb-8 text-center">
          <Badge
            variant="outline"
            className="mb-3 border-green-200 bg-green-50 text-green-700"
          >
            ORDER RECEIVED
          </Badge>
          <div className="flex flex-col items-center">
            <div className="flex items-center justify-center gap-3">
              <CircleCheckBigIcon className="h-8 w-8 text-green-600" />
              <h1 className="text-2xl font-bold text-gray-900 sm:text-3xl">
                Thank You For Your Order!
              </h1>
            </div>
            <p className="mt-3 max-w-lg text-gray-600">
              Your order #{orderNumber} has been received and is awaiting
              confirmation.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="space-y-6">
            <Card>
              <CardHeader><CardTitle>Order Information</CardTitle></CardHeader>
              <CardContent>
                <OrderInfo orderNumber={orderNumber} createdAt={createdAt} />
                <Separator className="my-4" />
                <ShippingAddress shippingAddress={shippingAddress} />
                <Separator className="my-4" />
                <div>
                  <h3 className="mb-2 font-medium">Delivery method</h3>
                  <p className="text-sm text-gray-600">{deliveryMethodLabel}</p>
                </div>
              </CardContent>
            </Card>

            {specialNotes && (
              <Card>
                <CardHeader className="pb-2"><CardTitle className="text-base">Order note</CardTitle></CardHeader>
                <CardContent>
                  <p className="whitespace-pre-wrap break-words text-sm text-gray-600">{specialNotes}</p>
                </CardContent>
              </Card>
            )}

            <Card>
              <CardHeader><CardTitle>Need Help?</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm text-gray-600">Contact customer support and quote your order number.</p>
                <Button asChild variant="outline" className="w-full">
                  <a href="tel:+233546729407">Call customer support</a>
                </Button>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader><CardTitle>Order Summary</CardTitle></CardHeader>
            <CardContent>
              <div className="mb-6">
                <h3 className="mb-3 font-medium">Ordered Items ({products.length})</h3>
                <div className="max-h-80 space-y-4 overflow-y-auto pr-2 custom-scrollbar">
                  {products.map((order, index) => {
                    const product = order?.item?.product
                    const imageUrl = product?.imageUrl || product?.images?.[0]?.url
                    const title = product?.title || "Product"
                    return (
                      <div
                        key={`${order?.item?.productId}-${order?.item?.variantId ?? "base"}-${index}`}
                        className="flex items-start gap-4"
                      >
                        <div className="relative h-16 w-16 flex-shrink-0 overflow-hidden rounded-md bg-gray-100">
                          {imageUrl ? (
                            <Image src={imageUrl} alt={title} fill sizes="64px" className="object-contain" />
                          ) : (
                            <div className="flex h-full items-center justify-center px-1 text-center text-[10px] text-gray-400">No image</div>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <h4 className="truncate text-sm font-medium">{title}</h4>
                          <p className="mt-1 text-xs text-gray-500">
                            {formatCurrency(Number(order?.item?.price) || 0, "GHS")}
                            {order?.item?.weight ? (
                              <span className="ml-1">
                                / {order.item.weight < 1 ? order.item.weight * 1000 : order.item.weight}{order.item.unit}
                              </span>
                            ) : null}
                          </p>
                        </div>
                        <div className="flex flex-col items-end">
                          <span className="text-sm font-medium">Qty: {order?.item?.quantity ?? order?.quantity ?? 0}</span>
                          <span className="mt-1 text-sm font-semibold">{formatCurrency(Number(order?.total) || 0, "GHS")}</span>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>

              <div className="space-y-3 border-t pt-4">
                <div className="flex justify-between">
                  <span className="text-sm text-gray-600">Subtotal</span>
                  <span className="text-sm font-medium">{formatCurrency(subtotal, "GHS")}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-gray-600">Delivery Fee</span>
                  <span className="text-sm font-medium">{formatCurrency(deliveryFee, "GHS")}</span>
                </div>
                {balanceDeducted > 0 && (
                  <div className="flex justify-between text-green-700">
                    <span className="text-sm">Credit applied</span>
                    <span className="text-sm font-medium">-{formatCurrency(balanceDeducted, "GHS")}</span>
                  </div>
                )}
                {creditAppliedTotal < 0 && (
                  <div className="flex justify-between text-red-600">
                    <span className="text-sm">Previous balance due</span>
                    <span className="text-sm font-medium">{formatCurrency(Math.abs(creditAppliedTotal), "GHS")}</span>
                  </div>
                )}
                <div className="flex justify-between border-t pt-3">
                  <span className="text-base font-medium">Order total</span>
                  <span className="text-base font-medium">{formatCurrency(grandTotal, "GHS")}</span>
                </div>
                <div className="flex justify-between">
                  <span className="font-semibold text-red-600">Total due</span>
                  <span className="font-semibold text-red-600">{formatCurrency(updatedOrderTotal, "GHS")}</span>
                </div>
              </div>

              <div className="mt-6 grid grid-cols-1 gap-3">
                <Button asChild variant="sowgreen" className="w-full"><Link href="/products">Continue Shopping</Link></Button>
                <Button asChild variant="outline" className="w-full"><Link href="/account/order-history">View Order History</Link></Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </main>
  )
}

export default ThankYouPage
