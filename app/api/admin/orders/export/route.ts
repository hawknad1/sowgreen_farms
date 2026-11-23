import { requireRole } from "@/lib/api/authz"
import prisma from "@/lib/prismadb"
import { NextRequest, NextResponse } from "next/server"

const MAX_EXPORT_ORDERS = 5_000
const MAX_RANGE_MS = 366 * 24 * 60 * 60 * 1_000

export async function GET(req: NextRequest) {
  const roleResult = await requireRole(["admin", "supervisor"])
  if (!roleResult.ok) return roleResult.response

  const fromValue = req.nextUrl.searchParams.get("from")
  const toValue = req.nextUrl.searchParams.get("to")
  if (!fromValue || !toValue) {
    return NextResponse.json(
      { error: "A start and end date are required" },
      { status: 400 }
    )
  }

  const from = new Date(fromValue)
  const to = new Date(toValue)
  if (
    Number.isNaN(from.getTime()) ||
    Number.isNaN(to.getTime()) ||
    from > to ||
    to.getTime() - from.getTime() > MAX_RANGE_MS
  ) {
    return NextResponse.json(
      { error: "Select a valid date range of no more than 366 days" },
      { status: 400 }
    )
  }
  to.setHours(23, 59, 59, 999)

  const [products, orders] = await Promise.all([
    prisma.product.findMany({
      orderBy: { title: "asc" },
      select: { id: true, title: true },
    }),
    prisma.order.findMany({
      where: {
        status: "confirmed",
        createdAt: { gte: from, lte: to },
      },
      orderBy: { createdAt: "asc" },
      take: MAX_EXPORT_ORDERS + 1,
      select: {
        id: true,
        orderNumber: true,
        status: true,
        createdAt: true,
        updatedAt: true,
        creditAppliedTotal: true,
        total: true,
        subtotal: true,
        deliveryFee: true,
        updatedOrderTotal: true,
        shippingAddress: {
          select: {
            id: true,
            name: true,
            region: true,
            city: true,
            address: true,
          },
        },
        products: {
          select: {
            productId: true,
            quantity: true,
            weight: true,
            unit: true,
            price: true,
            available: true,
            product: { select: { title: true } },
          },
        },
      },
    }),
  ])

  if (orders.length > MAX_EXPORT_ORDERS) {
    return NextResponse.json(
      { error: "The selected range is too large. Choose a smaller range." },
      { status: 413 }
    )
  }

  const response = NextResponse.json({ products, orders })
  response.headers.set("Cache-Control", "private, no-store")
  return response
}
