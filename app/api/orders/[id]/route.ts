import { auth } from "@/auth"
import { parseJsonWithSchema } from "@/lib/api/validation"
import prisma from "@/lib/prismadb"
import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { requireRole, requireUser } from "@/lib/api/authz"
import { calculateUnusedReservedCredit } from "@/lib/order-balance"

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

    if (user?.role !== "admin") {
      // Add this if you want admin-only access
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

    const whatsappOptInBool = Boolean(whatsappOptIn)

    // Fetch the existing order with related products
    const existingOrder = await prisma.order.findUnique({
      where: { id: orderId },
      include: { products: { include: { product: true } } },
    })

    if (!existingOrder) {
      return NextResponse.json({ message: "Order not found" }, { status: 404 })
    }

    const actorEmail = session.user?.email?.trim()
    if (!actorEmail || !(await canAccessOrder(actorEmail, existingOrder.userId))) {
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

    // Update or create the dispatch rider if provided
    let dispatchRiderId = existingOrder.dispatchRiderId

    if (dispatchRider) {
      const { fullName, phone } = dispatchRider

      const existingRider = await prisma.dispatchRider.findFirst({
        where: { fullName, phone },
      })

      if (existingRider) {
        dispatchRiderId = existingRider.id
      } else if (dispatchRiderId) {
        // Update existing dispatch rider by ID
        await prisma.dispatchRider.update({
          where: { id: dispatchRiderId },
          data: { fullName, phone },
        })
      } else {
        // Create a new dispatch rider if no match is found
        const newDispatchRider = await prisma.dispatchRider.create({
          data: { fullName, phone },
        })
        dispatchRiderId = newDispatchRider.id
      }
    }

    // Handle product updates only if `products` is defined
    if (products !== undefined) {
      if (products.length === 0) {
        // If `products` is explicitly an empty array, remove all products from the order
        await prisma.productOrder.deleteMany({
          where: { orderId },
        })
      } else {
        // Identify productOrder entries that should be removed
        const incomingProductIds = products.map((p: any) => p.productId)
        const productOrdersToRemove = existingOrder.products.filter(
          (p) => !incomingProductIds.includes(p.productId)
        )

        // Remove products that are no longer in the order
        const deletePromises = productOrdersToRemove.map((p) =>
          prisma.productOrder.delete({ where: { id: p.id } })
        )
        await Promise.all(deletePromises)

        // Add or update products in the order
        const updatedProductsPromises = products.map(
          async (product) => {
            const { productId, quantity, available, price, weight, unit } =
              product

            const existingProductOrder = existingOrder.products.find(
              (p) => p.productId === productId
            )

            if (existingProductOrder) {
              // Update the existing product in the order
              return prisma.productOrder.update({
                where: { id: existingProductOrder.id },
                data: {
                  quantity,
                  quantityTotal:
                    available !== false
                      ? (
                          quantity * (existingProductOrder.price || 0)
                        ).toString()
                      : "0",
                  available,
                },
              })
            }

            // Fetch product details for new product additions
            const productDetails = await prisma.product.findUnique({
              where: { id: productId },
            })

            if (!productDetails) {
              throw new Error(`Product with id ${productId} not found`)
            }

            // Add the new product to the order
            return prisma.productOrder.create({
              data: {
                orderId,
                productId,
                quantity,
                price: price || productDetails.price || 0,
                weight: weight || productDetails.weight || null,
                unit: unit || productDetails.unit || null,
                quantityTotal:
                  available !== false
                    ? (
                        quantity * (price || productDetails.price || 0)
                      ).toString()
                    : "0",
                available,
              },
            })
          }
        )

        await Promise.all(updatedProductsPromises)
      }
    }

    // Recalculate from payload when products were updated to avoid an extra DB read.
    const updatedTotal =
      products !== undefined
        ? products.reduce((sum: number, product: any) => {
            if (product.available === false) return sum
            return sum + (product.price || 0) * (product.quantity || 0)
          }, 0)
        : existingOrder.products.reduce((sum, productOrder) => {
            if (productOrder.available === false) return sum
            return sum + (productOrder.price || 0) * productOrder.quantity
          }, 0)

    // Settle legacy balances on the server when a staff confirmation marks a
    // fully credit-covered order as paid.
    const updatedOrder = await prisma.$transaction(async (transaction) => {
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

      return transaction.order.update({
        where: { id: orderId },
        data: {
        total: updatedTotal,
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
        whatsappOptIn: whatsappOptInBool,
        updatedBalance,
        creditAppliedTotal,
        specialNotes,
        shippingAddress: {
          update: {
            address,
            city,
            region,
            deliveryMethod,
            phone,
            email,
          },
        },
        },
        include: { products: { include: { product: true } } },
      })
    })

    return NextResponse.json(updatedOrder, { status: 200 })
  } catch (error) {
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
