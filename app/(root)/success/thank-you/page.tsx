import Image from "next/image"
import Link from "next/link"
import { auth } from "@/auth"
import prisma from "@/lib/prismadb"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { formatCurrency } from "@/lib/utils"
import { CircleCheckBigIcon } from "lucide-react"
import { OrderInfo } from "./OrderInfo"
import { ShippingAddress } from "./ShippingAddress"

export default async function ThankYouPage({
  searchParams,
}: {
  searchParams: Promise<{ order?: string }>
}) {
  const { order } = await searchParams
  const email = (await auth())?.user?.email?.trim()
  const ordersData = email && typeof order === "string" && /^SG\d{5}[A-Z]\d{2}$/.test(order)
    ? await prisma.order.findFirst({
        where: { orderNumber: order, user: { is: { email } } },
        select: {
          orderNumber: true, createdAt: true, shippingAddress: true,
          deliveryDate: true, subtotal: true, total: true, deliveryFee: true,
          specialNotes: true, updatedOrderTotal: true, balanceDeducted: true,
          creditAppliedTotal: true,
          products: {
            where: { OR: [{ available: true }, { available: null }, { available: { isSet: false } }] },
            select: {
              id: true, price: true, weight: true, unit: true, quantity: true,
              product: { select: { title: true, imageUrl: true, images: true } },
            },
          },
        },
      })
    : null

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
    products,
    specialNotes,
    balanceDeducted,
    creditAppliedTotal,
    createdAt,
  } = ordersData
  const subtotal = ordersData.subtotal ?? ordersData.total ?? 0
  const deliveryFee = ordersData.deliveryFee ?? 0
  const grandTotal = subtotal + deliveryFee
  const updatedOrderTotal = ordersData.updatedOrderTotal ?? grandTotal
  const method = shippingAddress?.deliveryMethod?.trim()
  const deliveryMethodLabel = method
    ? [method.toLowerCase().startsWith("home delivery") ? method : `Pick up - ${method}`, ordersData.deliveryDate]
        .filter(Boolean).join(" - ")
    : "Not specified"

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
              Your order #{orderNumber} has been received.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="space-y-6">
            <Card>
              <CardHeader><CardTitle>Order Information</CardTitle></CardHeader>
              <CardContent>
                <OrderInfo orderNumber={orderNumber} createdAt={createdAt.toISOString()} />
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
                  {products.map((item) => {
                    const { product } = item
                    const image = Array.isArray(product?.images) ? product.images[0] : null
                    const imageUrl = product?.imageUrl ||
                      (image && typeof image === "object" && "url" in image && typeof image.url === "string" ? image.url : null)
                    const title = product?.title || "Product"
                    return (
                      <div
                        key={item.id}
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
                            {formatCurrency(item.price ?? 0, "GHS")}
                            {item.weight ? (
                              <span className="ml-1">
                                / {item.weight < 1 ? item.weight * 1000 : item.weight}{item.unit}
                              </span>
                            ) : null}
                          </p>
                        </div>
                        <div className="flex flex-col items-end">
                          <span className="text-sm font-medium">Qty: {item.quantity}</span>
                          <span className="mt-1 text-sm font-semibold">{formatCurrency((item.price ?? 0) * item.quantity, "GHS")}</span>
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
