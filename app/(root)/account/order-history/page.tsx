import { auth } from "@/auth"
import prisma from "@/lib/prismadb"
import { redirect } from "next/navigation"
import OrderHistoryTable from "./OrderHistoryTable"
import type { OrderHistoryPage as OrderHistoryPageData } from "@/types/order-history"
import { getPaystackPublicKey } from "@/lib/paystack-config"

export const dynamic = "force-dynamic"
const PAGE_SIZE = 10

function normalizePage(value?: string) {
  const page = Number(value)
  return Number.isSafeInteger(page) && page > 0 ? page : 1
}

const OrderHistoryPage = async ({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>
}) => {
  const session = await auth()
  const email = session?.user?.email?.trim()
  if (!email) redirect("/sign-in?callbackUrl=/account/order-history")

  const actor = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  })
  if (!actor) redirect("/sign-in?callbackUrl=/account/order-history")

  const params = await searchParams
  const requestedPage = normalizePage(params.page)
  const where = { userId: actor.id }
  const total = await prisma.order.count({ where })
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const page = Math.min(requestedPage, totalPages)
  const rows = await prisma.order.findMany({
    where,
    orderBy: { createdAt: "desc" },
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
    select: {
      id: true,
      orderNumber: true,
      createdAt: true,
      status: true,
      total: true,
      subtotal: true,
      deliveryFee: true,
      updatedOrderTotal: true,
      remainingAmount: true,
      paymentMode: true,
      paymentAction: true,
      shippingAddress: {
        select: {
          name: true,
          email: true,
          phone: true,
          deliveryMethod: true,
        },
      },
    },
  })

  const history: OrderHistoryPageData = {
    orders: rows.map((order) => ({
      id: order.id,
      orderNumber: order.orderNumber,
      createdAt: order.createdAt.toISOString(),
      status: order.status ?? "processing",
      total: order.total ?? order.subtotal ?? 0,
      deliveryFee: order.deliveryFee ?? 0,
      updatedOrderTotal:
        order.updatedOrderTotal ??
        order.remainingAmount ??
        (order.total ?? 0) + (order.deliveryFee ?? 0),
      remainingAmount: order.remainingAmount ?? 0,
      paymentMode: order.paymentMode ?? "unknown",
      paymentAction: order.paymentAction ?? "pending",
      shippingAddress: {
        name: order.shippingAddress?.name ?? "Customer",
        email: order.shippingAddress?.email ?? email,
        phone: order.shippingAddress?.phone ?? "",
        deliveryMethod:
          order.shippingAddress?.deliveryMethod ?? "Not specified",
      },
    })),
    page,
    pageSize: PAGE_SIZE,
    total,
    totalPages,
  }
  const paystackPublicKey = getPaystackPublicKey()

  return (
    <div className="min-h-screen bg-white">
      <div className="container mx-auto px-4 py-10 lg:px-8 lg:py-14">
        <div className="max-w-4xl mx-auto">
          <div className="flex flex-col gap-y-8">
            {/* Title Section */}
            <div className="space-y-4">
              <h2 className="text-2xl font-bold text-gray-900">
                Order History
              </h2>
              <p className="text-base text-neutral-600">
                Below is a list of all orders, in reverse chronological order,
                that you have placed with Sowgreen.com.
              </p>
            </div>

            {/* Order History Table */}
            <div className="bg-white overflow-hidden">
              <OrderHistoryTable
                history={history}
                paystackPublicKey={paystackPublicKey}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default OrderHistoryPage
