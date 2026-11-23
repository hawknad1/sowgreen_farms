import { auth } from "@/auth"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { capitalizeName } from "@/lib/capitalizeName"
import prisma from "@/lib/prismadb"
import { TaxService } from "@/lib/serviceCharge"
import { getPaystackPublicKey } from "@/lib/paystack-config"
import { formatCurrency } from "@/lib/utils"
import type {
  CustomerOrderDetail,
  CustomerOrderImage,
} from "@/types/customer-order-detail"
import Image from "next/image"
import Link from "next/link"
import { notFound, redirect } from "next/navigation"
import CancelCustomerOrderDialog from "./CancelCustomerOrderDialog"
import EditNotesDialog from "./EditNotesDialog"
import PaystackPayNow from "./PaystackPayNow"
import EditOrderProductsDialog from "./EditOrderProductsDialog"
import ChangeDeliveryMethodDialog from "./DeliveryMethodDialog"

export const dynamic = "force-dynamic"

function formatDeliveryMethod(method: string) {
  const trimmed = method.trim()
  if (!trimmed) return "Not specified"
  if (trimmed.toLowerCase().startsWith("home delivery")) return trimmed
  return `PICK UP @ ${trimmed.replace(/^pickup-?/i, "").trim()}`
}

function titleCase(value: string) {
  return value
    .split(/[\s-]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ")
}

function imageList(value: unknown): CustomerOrderImage[] {
  if (!Array.isArray(value)) return []
  return value.filter(
    (image): image is CustomerOrderImage =>
      typeof image === "object" &&
      image !== null &&
      typeof (image as { url?: unknown }).url === "string",
  )
}

export default async function OrderDetailPage({
  params,
}: {
  params: Promise<{ orderNumber: string }>
}) {
  const { orderNumber: encodedOrderNumber } = await params
  const orderNumber = decodeURIComponent(encodedOrderNumber).trim()
  const session = await auth()
  const email = session?.user?.email?.trim()

  if (!email) {
    redirect(
      `/sign-in?callbackUrl=${encodeURIComponent(`/account/order-history/${orderNumber}`)}`,
    )
  }

  const actor = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  })
  if (!actor) redirect("/sign-in?callbackUrl=/account/order-history")

  const row = await prisma.order.findFirst({
    where: { orderNumber, userId: actor.id },
    select: {
      id: true,
      orderNumber: true,
      referenceNumber: true,
      createdAt: true,
      status: true,
      total: true,
      subtotal: true,
      deliveryFee: true,
      creditAppliedTotal: true,
      balanceDeducted: true,
      updatedOrderTotal: true,
      remainingAmount: true,
      paymentMode: true,
      paymentAction: true,
      specialNotes: true,
      deliveryDate: true,
      shippingAddress: {
        select: {
          name: true,
          region: true,
          city: true,
          address: true,
          phone: true,
          email: true,
          deliveryMethod: true,
        },
      },
      products: {
        select: {
          id: true,
          productId: true,
          price: true,
          weight: true,
          unit: true,
          quantity: true,
          quantityTotal: true,
          available: true,
          product: {
            select: {
              title: true,
              slug: true,
              imageUrl: true,
              images: true,
              quantity: true,
              price: true,
              variants: {
                select: {
                  id: true,
                  price: true,
                  discountedPrice: true,
                  weight: true,
                  unit: true,
                },
              },
            },
          },
        },
      },
    },
  })

  if (!row) notFound()

  const merchandiseTotal = row.total ?? row.subtotal ?? 0
  const deliveryFee = row.deliveryFee ?? 0
  const grandTotal = merchandiseTotal + deliveryFee
  const taxRate = await TaxService.getCurrentTaxRate()
  const paystackPublicKey = getPaystackPublicKey()
  const order: CustomerOrderDetail = {
    id: row.id,
    orderNumber: row.orderNumber,
    referenceNumber: row.referenceNumber,
    createdAt: row.createdAt.toISOString(),
    status: row.status ?? "processing",
    total: merchandiseTotal,
    deliveryFee,
    creditAppliedTotal: row.creditAppliedTotal ?? 0,
    balanceDeducted: row.balanceDeducted ?? 0,
    updatedOrderTotal:
      row.updatedOrderTotal ?? row.remainingAmount ?? grandTotal,
    paymentMode: row.paymentMode ?? "unknown",
    paymentAction: row.paymentAction ?? "pending",
    specialNotes: row.specialNotes ?? "",
    deliveryDate: row.deliveryDate ?? "",
    shippingAddress: {
      name: row.shippingAddress?.name ?? "Customer",
      region: row.shippingAddress?.region ?? "",
      city: row.shippingAddress?.city ?? "",
      address: row.shippingAddress?.address ?? "Not provided",
      phone: row.shippingAddress?.phone ?? "",
      email: row.shippingAddress?.email ?? email,
      deliveryMethod: row.shippingAddress?.deliveryMethod ?? "",
    },
    products: row.products.map((item) => {
      const matchingVariants = item.product.variants.filter(
        (variant) =>
          variant.weight === item.weight && variant.unit === item.unit,
      )
      const matchedVariant = matchingVariants.sort((left, right) => {
        const leftPrice = TaxService.calculatePriceWithRate(
          left.discountedPrice ?? left.price,
          taxRate,
        )
        const rightPrice = TaxService.calculatePriceWithRate(
          right.discountedPrice ?? right.price,
          taxRate,
        )
        return (
          Math.abs(leftPrice - (item.price ?? 0)) -
          Math.abs(rightPrice - (item.price ?? 0))
        )
      })[0]

      return {
        id: item.id,
        productId: item.productId,
        variantId: matchedVariant?.id ?? null,
        price: item.price ?? 0,
        weight: item.weight,
        unit: item.unit,
        quantity: item.quantity,
        quantityTotal: item.quantityTotal,
        available: item.available !== false,
        product: {
          title: item.product.title,
          slug: item.product.slug,
          imageUrl: item.product.imageUrl,
          images: imageList(item.product.images),
          stock: item.product.quantity + item.quantity,
          variants:
            item.product.variants.length > 0
              ? item.product.variants.map((variant) => ({
                  id: variant.id,
                  price: TaxService.calculatePriceWithRate(
                    variant.discountedPrice ?? variant.price,
                    taxRate,
                  ),
                  weight: variant.weight,
                  unit: variant.unit,
                }))
              : item.product.price == null
                ? []
                : [
                    {
                      id: "base",
                      price: TaxService.calculatePriceWithRate(
                        item.product.price,
                        taxRate,
                      ),
                      weight: item.weight,
                      unit: item.unit,
                    },
                  ],
        },
      }
    }),
  }

  const balanceSnapshot = order.creditAppliedTotal
  const accountAdjustment =
    balanceSnapshot < 0 ? Math.abs(balanceSnapshot) : order.balanceDeducted
  const canModify =
    order.status === "processing" && order.paymentAction !== "paid"

  return (
    <main className="min-h-screen bg-gray-50 px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl space-y-6">
        <Link
          href="/account/order-history"
          className="inline-flex text-sm font-medium text-sowgren_Color hover:underline"
        >
          ← Back to order history
        </Link>

        <section className="overflow-hidden rounded-xl bg-white">
          <div className="border-b border-gray-200 p-5 sm:p-6">
            <h1 className="text-2xl font-bold text-gray-900">
              Order #{order.orderNumber}
            </h1>
            <p className="mt-1 text-sm text-gray-500">
              Placed on{" "}
              {new Intl.DateTimeFormat("en-GH", {
                dateStyle: "long",
                timeStyle: "short",
              }).format(new Date(order.createdAt))}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-5 p-5 sm:grid-cols-4 sm:p-6">
            <div>
              <p className="text-sm text-gray-500">Status</p>
              <Badge
                className="mt-1"
                variant={
                  order.status === "cancelled" ? "destructive" : "outline"
                }
              >
                {titleCase(order.status)}
              </Badge>
            </div>
            <div>
              <p className="text-sm text-gray-500">Delivery</p>
              <p className="mt-1 text-sm font-medium text-gray-900">
                {formatDeliveryMethod(order.shippingAddress.deliveryMethod)}
              </p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Order total</p>
              <p className="mt-1 text-sm font-medium text-gray-900">
                {formatCurrency(grandTotal, "GHS")}
              </p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Payment</p>
              <p
                className={`mt-1 text-sm font-medium capitalize ${
                  order.paymentAction === "paid"
                    ? "text-emerald-700"
                    : "text-amber-700"
                }`}
              >
                {order.paymentAction === "paid"
                  ? `Paid (${order.paymentMode})`
                  : "Pending"}
              </p>
            </div>
          </div>
        </section>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="border-0 shadow-none">
            <CardHeader>
              <CardTitle className="text-lg">Delivery address</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1 text-sm text-gray-600">
              <p className="font-medium text-gray-900">
                {capitalizeName(order.shippingAddress.name)}
              </p>
              <p>{order.shippingAddress.address}</p>
              <p>
                {[order.shippingAddress.city, order.shippingAddress.region]
                  .filter(Boolean)
                  .join(", ")}
              </p>
              {order.shippingAddress.phone && (
                <p>{order.shippingAddress.phone}</p>
              )}
              {order.shippingAddress.email && (
                <p>{order.shippingAddress.email}</p>
              )}
              <EditNotesDialog order={order} />
            </CardContent>
          </Card>

          <Card className="border-0 shadow-none">
            <CardHeader>
              <CardTitle className="text-lg">Order summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <SummaryRow
                label="Subtotal"
                value={formatCurrency(order.total, "GHS")}
              />
              <SummaryRow
                label="Delivery fee"
                value={formatCurrency(order.deliveryFee, "GHS")}
              />
              {accountAdjustment !== 0 && (
                <SummaryRow
                  label={balanceSnapshot > 0 ? "Credit applied" : "Debit balance"}
                  value={formatCurrency(accountAdjustment, "GHS")}
                  className={
                    balanceSnapshot > 0 ? "text-emerald-700" : "text-red-700"
                  }
                />
              )}
              <SummaryRow
                label="Total"
                value={formatCurrency(grandTotal, "GHS")}
                strong
              />
              {order.paymentAction !== "paid" &&
                order.updatedOrderTotal > 0 && (
                  <SummaryRow
                    label="Total due"
                    value={formatCurrency(order.updatedOrderTotal, "GHS")}
                    className="text-red-700"
                    strong
                  />
                )}
            </CardContent>
          </Card>
        </div>

        <section className="flex flex-col gap-4 rounded-xl border border-gray-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold text-gray-900">Order actions</h2>
            <p className="mt-1 text-sm text-gray-500">
              {canModify
                ? "You can update products, delivery, notes or cancel while the order is processing."
                : "Order details are locked after confirmation or payment."}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:flex">
            <PaystackPayNow order={order} publicKey={paystackPublicKey} />
            <EditOrderProductsDialog order={order} />
            <ChangeDeliveryMethodDialog order={order} />
            <CancelCustomerOrderDialog order={order} />
          </div>
        </section>

        <Card className="border-0 shadow-none">
          <CardHeader>
            <CardTitle className="text-lg">
              Order items ({order.products.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {order.products.map((item) => {
              const image = item.product.images[0]?.url || item.product.imageUrl
              const lineTotal = item.price * item.quantity
              const content = (
                <div
                  className={`flex gap-4 ${!item.available ? "opacity-60" : ""}`}
                >
                  <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-gray-50">
                    <Image
                      src={image}
                      alt={item.product.title}
                      fill
                      sizes="80px"
                      className="object-contain p-1"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-medium text-gray-900">
                      {item.product.title}
                      {!item.available && " — unavailable"}
                    </h3>
                    <p className="mt-1 text-sm text-gray-500">
                      {formatCurrency(item.price, "GHS")}
                      {item.weight !== null &&
                        ` / ${item.weight}${item.unit ?? ""}`}
                    </p>
                    <p className="mt-2 text-sm text-gray-600">
                      Quantity: {item.quantity}
                    </p>
                  </div>
                  <p className="shrink-0 text-sm font-semibold text-gray-900">
                    {formatCurrency(lineTotal, "GHS")}
                  </p>
                </div>
              )
              return (
                <div
                  key={item.id}
                  className="rounded-lg border border-gray-200 p-4"
                >
                  {item.product.slug ? (
                    <Link href={`/products/${item.product.slug}`}>
                      {content}
                    </Link>
                  ) : (
                    content
                  )}
                </div>
              )
            })}
          </CardContent>
        </Card>
      </div>
    </main>
  )
}

function SummaryRow({
  label,
  value,
  className = "",
  strong = false,
}: {
  label: string
  value: string
  className?: string
  strong?: boolean
}) {
  return (
    <div
      className={`flex justify-between border-t border-gray-100 pt-3 first:border-0 first:pt-0 ${className}`}
    >
      <span className={strong ? "font-semibold" : "text-sm"}>{label}</span>
      <span className={strong ? "font-semibold" : "text-sm font-medium"}>
        {value}
      </span>
    </div>
  )
}
