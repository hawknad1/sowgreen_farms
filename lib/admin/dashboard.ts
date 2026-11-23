import "server-only"

import { Prisma } from "@prisma/client"
import prisma from "@/lib/prismadb"
import type {
  AdminOrdersPage,
  DashboardSummary,
} from "@/types/admin-dashboard"

const ADMIN_ORDERS_PAGE_SIZE = 20
const ALLOWED_ORDER_SORTS = new Set([
  "orderNumber",
  "createdAt",
  "status",
  "updatedOrderTotal",
  "paymentAction",
])

interface AdminOrdersQuery {
  page?: string
  query?: string
  status?: string
  sort?: string
  direction?: string
}

function positivePage(value?: string) {
  const parsed = Number(value)
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : 1
}

export async function getDashboardSummary(): Promise<DashboardSummary> {
  const [totalTransactions, totalProducts, uniqueCustomers, revenueRows] =
    await Promise.all([
      prisma.order.count(),
      prisma.product.count(),
      prisma.shippingAddress.groupBy({
        by: ["email"],
        where: { email: { not: "" } },
      }),
      prisma.order.aggregateRaw({
        pipeline: [
          { $match: { paymentAction: "paid" } },
          {
            $group: {
              _id: null,
              totalRevenue: {
                $sum: {
                  $ifNull: [
                    "$updatedOrderTotal",
                    {
                      $add: [
                        { $ifNull: ["$total", 0] },
                        { $ifNull: ["$deliveryFee", 0] },
                      ],
                    },
                  ],
                },
              },
              paidTransactions: { $sum: 1 },
            },
          },
        ],
      }),
    ])

  const revenue = Array.isArray(revenueRows)
    ? (revenueRows[0] as {
        totalRevenue?: number
        paidTransactions?: number
      })
    : undefined

  return {
    totalRevenue: revenue?.totalRevenue ?? 0,
    paidTransactions: revenue?.paidTransactions ?? 0,
    totalCustomers: uniqueCustomers.length,
    totalTransactions,
    totalProducts,
  }
}

export async function getAdminOrdersPage(
  input: AdminOrdersQuery
): Promise<AdminOrdersPage> {
  const requestedPage = positivePage(input.page)
  const query = input.query?.trim().slice(0, 80)
  const status = input.status?.trim().slice(0, 40)
  const sort = ALLOWED_ORDER_SORTS.has(input.sort ?? "")
    ? input.sort!
    : "createdAt"
  const direction: Prisma.SortOrder =
    input.direction === "asc" ? "asc" : "desc"

  const where: Prisma.OrderWhereInput = {
    ...(status ? { status } : {}),
    ...(query
      ? {
          OR: [
            {
              orderNumber: {
                contains: query,
                mode: "insensitive" as const,
              },
            },
            {
              shippingAddress: {
                is: {
                  name: { contains: query, mode: "insensitive" as const },
                },
              },
            },
          ],
        }
      : {}),
  }

  const total = await prisma.order.count({ where })
  const totalPages = Math.max(1, Math.ceil(total / ADMIN_ORDERS_PAGE_SIZE))
  const page = Math.min(requestedPage, totalPages)
  const orderBy = {
    [sort]: direction,
  } as Prisma.OrderOrderByWithRelationInput

  const orders = await prisma.order.findMany({
    where,
    orderBy,
    skip: (page - 1) * ADMIN_ORDERS_PAGE_SIZE,
    take: ADMIN_ORDERS_PAGE_SIZE,
    select: {
      id: true,
      orderNumber: true,
      createdAt: true,
      shippingAddress: { select: { name: true } },
      status: true,
      total: true,
      deliveryFee: true,
      creditAppliedTotal: true,
      updatedOrderTotal: true,
      paymentAction: true,
    },
  })

  return {
    orders: orders.map((order) => ({
      ...order,
      shippingAddress: order.shippingAddress ?? { name: "Unknown customer" },
      createdAt: order.createdAt.toISOString(),
    })),
    page,
    pageSize: ADMIN_ORDERS_PAGE_SIZE,
    total,
    totalPages,
  }
}
