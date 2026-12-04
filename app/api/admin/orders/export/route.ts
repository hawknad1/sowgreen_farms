import { requireRole } from "@/lib/api/authz"
import prisma from "@/lib/prismadb"
import { deliveredExportBasePrice, deliveryExportDay, parseExportDay } from "@/lib/order-export"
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

  const from = parseExportDay(fromValue)
  const to = parseExportDay(toValue)
  if (
    !from ||
    !to ||
    from > to ||
    to.getTime() - from.getTime() > MAX_RANGE_MS
  ) {
    return NextResponse.json(
      { error: "Select a valid date range of no more than 366 days" },
      { status: 400 }
    )
  }
  const status = req.nextUrl.searchParams.get("status") ?? "confirmed"
  if (status !== "confirmed" && status !== "delivered") {
    return NextResponse.json({ error: "Invalid export status" }, { status: 400 })
  }
  const endExclusive = new Date(to.getTime() + 86_400_000)
  const deliveryDays = new Map<string, string>()
  if (status === "delivered") {
    const dates = await prisma.order.groupBy({
      by: ["deliveryDate"],
      where: { status, deliveryDate: { not: null } },
    })
    for (const { deliveryDate } of dates) {
      if (!deliveryDate) continue
      const day = deliveryExportDay(deliveryDate)
      if (day && day >= fromValue && day <= toValue) {
        deliveryDays.set(deliveryDate, day)
      }
    }
  }

  const [products, orders] = await Promise.all([
    prisma.product.findMany({
      orderBy: { title: "asc" },
      select: { id: true, title: true },
    }),
    prisma.order.findMany({
      where: {
        status,
        ...(status === "delivered"
          ? { deliveryDate: { in: [...deliveryDays.keys()] } }
          : { createdAt: { gte: from, lt: endExclusive } }),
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
        deliveryDate: true,
        paymentMode: true,
        paymentAction: true,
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
          // Load the scalar fields known to the running Prisma client.
          include: {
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

  const response = NextResponse.json({
    products,
    orders: orders.map((order) => ({
      ...order,
      products: order.products.map((line) => ({
        productId: line.productId,
        quantity: line.quantity,
        weight: line.weight,
        unit: line.unit,
        price: line.price,
        available: line.available,
        product: line.product,
        baseUnitPrice: status === "delivered"
          ? deliveredExportBasePrice(order.createdAt, line)
          : undefined,
      })),
      exportDay: status === "delivered"
        ? deliveryDays.get(order.deliveryDate ?? "")
        : order.createdAt.toISOString().slice(0, 10),
    })),
  })
  response.headers.set("Cache-Control", "private, no-store")
  return response
}
