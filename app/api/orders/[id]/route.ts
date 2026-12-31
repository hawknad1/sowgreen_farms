import { auth } from "@/auth"
import { parseJsonWithSchema } from "@/lib/api/validation"
import prisma from "@/lib/prismadb"
import { after, NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { requireRole, requireUser } from "@/lib/api/authz"
import { calculateUnusedReservedCredit } from "@/lib/order-balance"
import { cancelOrder } from "@/lib/order-cancellation"
import { applyOrderStockChanges, InsufficientOrderStock, orderStockChanges } from "@/lib/order-stock"
import { isOrderWriteConflict, nextOrderVersion, OrderWriteConflict } from "@/lib/order-write"
import { scheduleOrderCancellationAlert } from "@/lib/twilio/order-cancellation-alert"
import { queueConfirmations } from "@/lib/twilio/confirmation-queue"
import { revalidatePath } from "next/cache"

async function canAccessOrder(userEmail: string, orderUserId?: string | null) {
  const actor = await prisma.user.findUnique({
    where: { email: userEmail },
    select: { id: true, role: true },
  })

  if (!actor) return false
  if (actor.role === "admin" || actor.role === "supervisor") return true
  return Boolean(orderUserId && actor.id === orderUserId)
}

const orderProductSchema = z.object({
  id: z.string().optional(),
  productId: z.string().min(1),
  quantity: z.number().int().nonnegative(),
  price: z.number().nonnegative().nullable().optional(),
  weight: z.number().nullable().optional(),
  unit: z.string().nullable().optional(),
  available: z.boolean().optional().default(true),
})

const updateOrderSchema = z
  .object({
    status: z.string().optional(),
    dispatchRider: z
      .object({
        fullName: z.string().min(1),
        phone: z.string().min(7),
      })
      .optional(),
    paymentAction: z.string().optional(),
    last4Digits: z.string().nullable().optional(),
    cardType: z.string().nullable().optional(),
    paymentMode: z.string().nullable().optional(),
    deliveryDate: z.string().optional(),
    deliveryMethod: z.string().optional(),
    whatsappOptIn: z.boolean().optional(),
    deliveryFee: z.coerce.number().nonnegative().optional(),
    specialNotes: z.string().optional(),
    subtotal: z.coerce.number().nonnegative().optional(),
    total: z.coerce.number().nonnegative().optional(),
    shippingAddress: z.any().optional(),
    referenceNumber: z.string().optional(),
    balanceDeducted: z.number().optional(),
    updatedBalance: z.number().optional(),
    balanceApplied: z.boolean().optional(),
    creditAppliedTotal: z.number().optional(),
    updatedOrderTotal: z.coerce.number().optional(),
    address: z.string().optional(),
    city: z.string().optional(),
    region: z.string().optional(),
    phone: z.string().optional(),
    email: z.string().email().optional(),
    products: z.array(orderProductSchema).optional(),
  })
  .passthrough()

export async function GET(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params
  try {
    const userResult = await requireUser()
    if (!userResult.ok) return userResult.response

    const id = params.id
    const order = await prisma.order.findUnique({
      where: { id },
      include: {
        shippingAddress: true,
        dispatchRider: true,
        products: {
          include: {
            product: {
              include: {
                partner: true,
              },
            }, // Include product details in the response
          },
        },
      },
    })

    if (!order) {
      return NextResponse.json({ message: "Order not found" }, { status: 404 })
    }
    if (!(await canAccessOrder(userResult.email, order.userId))) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }
    return NextResponse.json(order)
  } catch (error) {
    return NextResponse.json(
      { message: "couldnt fetch order!" },
      { status: 500 }
    )
  }
}

export async function DELETE(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params
  try {
    const session = await auth()
    if (!session) {
      return NextResponse.json(
        { error: "Unauthorized - You must be logged in" },
        { status: 401 }
      )
    }

    // 2. Check user role (if you have admin/users distinction)
    const user = await prisma.user.findUnique({
      where: { email: session.user?.email },
    })

    if (user?.role !== "admin" && user?.role !== "supervisor") {
      return NextResponse.json(
        { error: "Forbidden - You don't have permission" },
        { status: 403 }
      )
    }

    const { id } = params

    const deletedOrder = await prisma.order.delete({
      where: { id },
    })
    return NextResponse.json(
      { message: "Order deleted successfully", deletedOrder },
      { status: 200 }
    )
  } catch (error: any) {
    console.error("Delete order error:", error)

    if (error.code === "P2025") {
      // Prisma specific error for "Record not found"
      return NextResponse.json({ message: "Order not found" }, { status: 404 })
    }

    return NextResponse.json(
      { message: "Failed to delete order", error: error.message },
      { status: 500 }
    )
  }
}

export async function PUT(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params
  try {
    const session = await auth()
    if (!session) {
      return NextResponse.json(
        { error: "Unauthorized - You must be logged in" },
        { status: 401 }
      )
    }

    const parsed = await parseJsonWithSchema(req, updateOrderSchema)
    if (!parsed.ok) return parsed.response

    const {
      status,
      dispatchRider,
      paymentAction,
      last4Digits,
      cardType,
      paymentMode,
      deliveryDate,
      deliveryMethod,
      whatsappOptIn,
      deliveryFee,
      specialNotes,
      subtotal,
      shippingAddress,
      referenceNumber,
      balanceDeducted,
      updatedBalance,
      balanceApplied,
      creditAppliedTotal,
      updatedOrderTotal,
      address,
      city,
      region,
      phone,
      email,
      products, // Allow products to be undefined to signify no change
    } = parsed.data

    const orderId = params.id

    const actorEmail = session.user?.email?.trim()
    if (!actorEmail) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const actor = await prisma.user.findUnique({
      where: { email: actorEmail },
      select: { role: true },
    })
    if (actor?.role !== "admin" && actor?.role !== "supervisor") {
      return NextResponse.json(
        { error: "Only staff can modify order financial, product, or status data" },
        { status: 403 }
      )
    }

    if (status === "cancelled") {
      const result = await cancelOrder(orderId)
      if (result.outcome === "missing") {
        return NextResponse.json({ message: "Order not found" }, { status: 404 })
      }
      if (result.outcome === "ineligible") {
        return NextResponse.json({ message: "A delivered order cannot be cancelled" }, { status: 409 })
      }
      if (result.outcome === "cancelled") {
        scheduleOrderCancellationAlert(result.order.id, result.order.orderNumber)
        revalidatePath("/account/order-history")
        revalidatePath(`/account/order-history/${result.order.orderNumber}`)
      }
      return NextResponse.json(result.order)
    }

    const existingOrder = await prisma.order.findUnique({
      where: { id: orderId },
      include: { products: true },
    })
    if (!existingOrder) {
      return NextResponse.json({ message: "Order not found" }, { status: 404 })
    }
    if (existingOrder.status === "cancelled") {
      return NextResponse.json({ message: "A cancelled order cannot be edited" }, { status: 409 })
    }

    const updatedAt = nextOrderVersion(existingOrder.updatedAt)
    const updatedOrder = await prisma.$transaction(async (transaction) => {
      const claimed = await transaction.order.updateMany({
        where: { id: orderId, updatedAt: existingOrder.updatedAt },
        data: { updatedAt },
      })
      if (claimed.count !== 1) throw new OrderWriteConflict()

      let dispatchRiderId = existingOrder.dispatchRiderId
      if (dispatchRider) {
        const existingRider = await transaction.dispatchRider.findFirst({ where: dispatchRider })
        if (existingRider) {
          dispatchRiderId = existingRider.id
        } else if (dispatchRiderId) {
          await transaction.dispatchRider.update({ where: { id: dispatchRiderId }, data: dispatchRider })
        } else {
          const newRider = await transaction.dispatchRider.create({ data: dispatchRider })
          dispatchRiderId = newRider.id
        }
      }

      let updatedTotal = existingOrder.products.reduce((sum, line) => (
        sum + (line.available === false ? 0 : (line.price ?? 0) * line.quantity)
      ), 0)
      if (products) {
        const unmatched = new Map(existingOrder.products.map((line) => [line.id, line]))
        const edits = products.map((product) => {
          const line = product.id
            ? unmatched.get(product.id)
            : [...unmatched.values()].find((candidate) => candidate.productId === product.productId)
          if (line?.productId !== product.productId) return { product, line: undefined }
          unmatched.delete(line.id)
          return { product, line }
        })
        const newLines = edits.filter(({ line }) => !line)
        const catalog = newLines.length ? await transaction.product.findMany({
          where: { id: { in: [...new Set(newLines.map(({ product }) => product.productId))] } },
          select: { id: true, price: true, weight: true, unit: true },
        }) : []
        const catalogById = new Map(catalog.map((product) => [product.id, product]))

        await applyOrderStockChanges(transaction, orderStockChanges(existingOrder.products, products))
        if (unmatched.size) {
          await transaction.productOrder.deleteMany({ where: { id: { in: [...unmatched.keys()] } } })
        }

        updatedTotal = 0
        const additions = []
        for (const { product, line } of edits) {
          const { productId, quantity, available } = product
          const catalogProduct = catalogById.get(productId)
          if (!line && !catalogProduct) throw new InsufficientOrderStock()
          const price = line ? line.price ?? 0 : product.price ?? catalogProduct?.price ?? 0
          const lineTotal = available ? price * quantity : 0
          updatedTotal += lineTotal
          const data = { quantity, available, quantityTotal: String(lineTotal) }
          if (!line) {
            additions.push({
              ...data, orderId, productId, price,
              weight: product.weight ?? catalogProduct?.weight ?? null,
              unit: product.unit ?? catalogProduct?.unit ?? null,
            })
          } else if (line.quantity !== quantity || line.available !== available || line.quantityTotal !== data.quantityTotal) {
            await transaction.productOrder.update({ where: { id: line.id }, data })
          }
        }
        if (additions.length) await transaction.productOrder.createMany({ data: additions })
      }

      // Settle legacy balances when staff marks a fully covered order as paid.
      const isNewlyPaid =
        paymentAction === "paid" && existingOrder.paymentAction !== "paid"
      let resolvedBalanceApplied = balanceApplied
      let resolvedBalanceDeducted = balanceDeducted
      const orderGrandTotal =
        updatedTotal + (deliveryFee ?? existingOrder.deliveryFee ?? 0)

      if (isNewlyPaid && existingOrder.balanceApplied && existingOrder.userId) {
        const refund = calculateUnusedReservedCredit(
          orderGrandTotal,
          existingOrder.balanceDeducted,
        )
        if (refund > 0) {
          await transaction.user.update({
            where: { id: existingOrder.userId },
            data: { balance: { increment: refund } },
          })
          resolvedBalanceDeducted = Math.max(
            0,
            (existingOrder.balanceDeducted ?? 0) - refund,
          )
        }
      } else if (
        isNewlyPaid &&
        !existingOrder.balanceApplied &&
        existingOrder.userId
      ) {
        const account = await transaction.user.findUnique({
          where: { id: existingOrder.userId },
          select: { balance: true },
        })
        const currentBalance = account?.balance ?? 0
        const snapshot = existingOrder.creditAppliedTotal ?? 0
        const settlement =
          snapshot < 0
            ? Math.min(Math.abs(Math.min(currentBalance, 0)), Math.abs(snapshot))
            : -Math.min(
                Math.max(currentBalance, 0),
                Math.max(
                  existingOrder.balanceDeducted ?? snapshot,
                  0,
                ),
                orderGrandTotal,
              )
        if (settlement !== 0) {
          await transaction.user.update({
            where: { id: existingOrder.userId },
            data: { balance: { increment: settlement } },
          })
        }
        resolvedBalanceApplied = true
      }

      const saved = await transaction.order.update({
        where: { id: orderId },
        data: {
        total: updatedTotal,
        updatedAt,
        status,
        // dispatchRider,
        dispatchRider: dispatchRiderId
          ? {
              connect: { id: dispatchRiderId },
            }
          : undefined,
        paymentAction,
        deliveryDate,
        balanceDeducted: resolvedBalanceDeducted,
        balanceApplied: resolvedBalanceApplied,
        deliveryFee,
        last4Digits,
        cardType,
        paymentMode,
        referenceNumber,
        subtotal,
        updatedOrderTotal,
        whatsappOptIn,
        updatedBalance,
        creditAppliedTotal,
        specialNotes,
        shippingAddress: [address, city, region, deliveryMethod, phone, email].some(
          (value) => value !== undefined,
        ) ? {
          update: {
            address,
            city,
            region,
            deliveryMethod,
            phone,
            email,
          },
        } : undefined,
        },
        include: { products: { include: { product: true } } },
      })
      if (saved.status === "confirmed" && existingOrder.status !== "confirmed") {
        await queueConfirmations(transaction, saved)
      }
      return saved
    }, { maxWait: 3_000, timeout: 15_000 })
    if (updatedOrder.status === "confirmed" && existingOrder.status !== "confirmed") {
      after(async () => {
        try {
          const { notifyConfirmedOrder } = await import("@/lib/twilio/order-confirmation")
          await notifyConfirmedOrder(orderId, updatedOrder.updatedAt.getTime())
        } catch {
          console.warn("Order confirmation notifications incomplete", { orderId })
        }
      })
    }
    return NextResponse.json(updatedOrder, { status: 200 })
  } catch (error) {
    if (isOrderWriteConflict(error)) {
      return NextResponse.json({ message: "This order was already updated. Refresh and try again." }, { status: 409 })
    }
    if (error instanceof InsufficientOrderStock) {
      return NextResponse.json({ message: "One or more products no longer have sufficient stock" }, { status: 409 })
    }
    console.error(error)
    return NextResponse.json({ message: error }, { status: 500 })
  }
}

export async function PATCH(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params
  const orderId = params.id

  const roleResult = await requireRole(["admin", "supervisor"])
  if (!roleResult.ok) return roleResult.response

  try {
    const parsed = await parseJsonWithSchema(
      req,
      z.object({ repliedNote: z.string().trim().min(1).max(1000) }),
    )
    if (!parsed.ok) return parsed.response

    // 2. Use Prisma's 'push' to add the new note to the array
    const updatedOrder = await prisma.order.update({
      where: {
        id: orderId,
      },
      data: {
        repliedNotes: {
          push: {
            text: parsed.data.repliedNote,
            sender: roleResult.session.user?.name || roleResult.actor.email,
            read: false, // Mark as unread by default

            // The timestamp is set by default in the schema
          },
        },
      },
    })

    // 3. Return the entire updated order object
    return NextResponse.json(updatedOrder, { status: 200 })
  } catch (error) {
    console.error("Failed to update order:", error)
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 })
  }
}
