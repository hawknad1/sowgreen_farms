import "server-only"

import type { Prisma } from "@prisma/client"
import prisma from "@/lib/prismadb"
import type { TransactionChartPoint, TransactionsPage } from "@/types/admin-transactions"

const PAGE_SIZE = 25
const CHART_DAYS = 90

export interface TransactionQuery {
  page?: string
  query?: string
  paymentAction?: string
}

export function transactionAmount(order: {
  updatedOrderTotal: number | null
  total: number | null
  deliveryFee: number | null
}) {
  return order.updatedOrderTotal ?? (order.total ?? 0) + (order.deliveryFee ?? 0)
}

function positivePage(value?: string) {
  const parsed = Number(value)
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : 1
}

export function transactionWhere(input: TransactionQuery): Prisma.OrderWhereInput {
  const query = input.query?.trim().slice(0, 80)
  const paymentAction = input.paymentAction?.trim().slice(0, 30)

  return {
    ...(paymentAction && paymentAction !== "all" ? { paymentAction } : {}),
    ...(query
      ? {
          OR: [
            { orderNumber: { contains: query, mode: "insensitive" as const } },
            { shippingAddress: { is: { name: { contains: query, mode: "insensitive" as const } } } },
          ],
        }
      : {}),
  }
}

export async function getTransactionChart(): Promise<TransactionChartPoint[]> {
  const today = new Date()
  today.setUTCHours(23, 59, 59, 999)
  const start = new Date(today)
  start.setUTCDate(start.getUTCDate() - (CHART_DAYS - 1))
  start.setUTCHours(0, 0, 0, 0)

  const paidOrders = await prisma.order.findMany({
    where: { paymentAction: "paid", createdAt: { gte: start, lte: today } },
    select: { createdAt: true, updatedOrderTotal: true, total: true, deliveryFee: true },
  })

  const totals = new Map<string, { revenue: number; transactions: number }>()
  for (const order of paidOrders) {
    const key = order.createdAt.toISOString().slice(0, 10)
    const current = totals.get(key) ?? { revenue: 0, transactions: 0 }
    current.revenue += transactionAmount(order)
    current.transactions += 1
    totals.set(key, current)
  }

  return Array.from({ length: CHART_DAYS }, (_, index) => {
    const date = new Date(start)
    date.setUTCDate(start.getUTCDate() + index)
    const key = date.toISOString().slice(0, 10)
    const value = totals.get(key)
    return {
      date: key,
      revenue: Math.round((value?.revenue ?? 0) * 100) / 100,
      transactions: value?.transactions ?? 0,
    }
  })
}

export async function getTransactionsPage(input: TransactionQuery): Promise<TransactionsPage> {
  const requestedPage = positivePage(input.page)
  const where = transactionWhere(input)
  const total = await prisma.order.count({ where })
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const page = Math.min(requestedPage, totalPages)

  const orders = await prisma.order.findMany({
    where,
    orderBy: { createdAt: "desc" },
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
    select: {
      id: true,
      orderNumber: true,
      updatedOrderTotal: true,
      total: true,
      deliveryFee: true,
      paymentMode: true,
      paymentAction: true,
      status: true,
      createdAt: true,
      shippingAddress: { select: { name: true, email: true } },
    },
  })

  return {
    rows: orders.map((order) => ({
      id: order.id,
      orderNumber: order.orderNumber,
      customerName: order.shippingAddress?.name ?? "Unknown customer",
      customerEmail: order.shippingAddress?.email ?? "",
      amount: transactionAmount(order),
      paymentMode: order.paymentMode ?? "Not recorded",
      paymentAction: order.paymentAction ?? "pending",
      status: order.status ?? "processing",
      createdAt: order.createdAt.toISOString(),
    })),
    page,
    pageSize: PAGE_SIZE,
    total,
    totalPages,
  }
}
