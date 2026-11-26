import { requireUser } from "@/lib/api/authz"
import { parseJsonWithSchema } from "@/lib/api/validation"
import prisma from "@/lib/prismadb"
import { TaxService } from "@/lib/serviceCharge"
import { calculateReservedAmountDue } from "@/lib/order-balance"
import { revalidatePath } from "next/cache"
import { NextResponse } from "next/server"
import { z } from "zod"

const schema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        variantId: z.string().min(1).nullable().optional(),
        quantity: z.number().int().min(1).max(999),
      }),
    )
    .min(1)
    .max(100),
})

class OrderEditConflict extends Error {}
class InsufficientStock extends Error {}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const userResult = await requireUser()
  if (!userResult.ok) return userResult.response

  const parsed = await parseJsonWithSchema(request, schema)
  if (!parsed.ok) return parsed.response

  const keys = parsed.data.items.map(
    (item) => `${item.productId}:${item.variantId ?? "base"}`,
  )
  if (new Set(keys).size !== keys.length) {
    return NextResponse.json(
      { message: "Duplicate products or variants are not allowed" },
      { status: 400 },
    )
  }

  const actor = await prisma.user.findUnique({
    where: { email: userResult.email },
    select: { id: true },
  })
  if (!actor) {
    return NextResponse.json({ message: "User not found" }, { status: 404 })
  }

  const { id } = await params
  const order = await prisma.order.findFirst({
    where: { id, userId: actor.id },
    select: {
      id: true,
      orderNumber: true,
      status: true,
      paymentAction: true,
      deliveryFee: true,
      creditAppliedTotal: true,
      balanceDeducted: true,
      products: { select: { productId: true, quantity: true } },
    },
  })
  if (!order) {
    return NextResponse.json({ message: "Order not found" }, { status: 404 })
  }
  if (order.status !== "processing" || order.paymentAction === "paid") {
    return NextResponse.json(
      { message: "Products can no longer be changed for this order" },
      { status: 409 },
    )
  }

  const productIds = [...new Set(parsed.data.items.map((item) => item.productId))]
  const catalog = await prisma.product.findMany({
    where: { id: { in: productIds } },
    select: {
      id: true,
      price: true,
      quantity: true,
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
  })
  if (catalog.length !== productIds.length) {
    return NextResponse.json(
      { message: "One or more selected products are unavailable" },
      { status: 409 },
    )
  }

  const catalogById = new Map(catalog.map((product) => [product.id, product]))
  const taxRate = await TaxService.getCurrentTaxRate()
  const validatedItems: Array<{
    productId: string
    quantity: number
    price: number
    baseUnitPrice: number
    weight: number | null
    unit: string | null
  }> = []
  let subtotal = 0

  for (const item of parsed.data.items) {
    const product = catalogById.get(item.productId)!
    const variant = item.variantId
      ? product.variants.find((candidate) => candidate.id === item.variantId)
      : null
    const basePrice =
      variant?.discountedPrice ?? variant?.price ??
      (!item.variantId ? product.price : null)
    if (basePrice == null) {
      return NextResponse.json(
        { message: "A selected product option is no longer available" },
        { status: 409 },
      )
    }
    const price = TaxService.calculatePriceWithRate(basePrice, taxRate)
    subtotal += price * item.quantity
    validatedItems.push({
      productId: item.productId,
      quantity: item.quantity,
      price,
      baseUnitPrice: basePrice,
      weight: variant?.weight ?? null,
      unit: variant?.unit ?? null,
    })
  }

  subtotal = TaxService.roundCurrency(subtotal)
  const grandTotal = TaxService.roundCurrency(subtotal + (order.deliveryFee ?? 0))
  const amountDue = calculateReservedAmountDue(
    grandTotal,
    order.creditAppliedTotal,
    order.balanceDeducted,
  )

  const existingQuantities = new Map<string, number>()
  for (const item of order.products) {
    existingQuantities.set(
      item.productId,
      (existingQuantities.get(item.productId) ?? 0) + item.quantity,
    )
  }
  const desiredQuantities = new Map<string, number>()
  for (const item of validatedItems) {
    desiredQuantities.set(
      item.productId,
      (desiredQuantities.get(item.productId) ?? 0) + item.quantity,
    )
  }

  try {
    await prisma.$transaction(async (transaction) => {
      const locked = await transaction.order.updateMany({
        where: {
          id: order.id,
          userId: actor.id,
          status: "processing",
          paymentAction: { not: "paid" },
        },
        data: {
          total: subtotal,
          subtotal,
          updatedOrderTotal: amountDue,
          remainingAmount: amountDue,
        },
      })
      if (locked.count !== 1) throw new OrderEditConflict()

      const changedProductIds = new Set([
        ...existingQuantities.keys(),
        ...desiredQuantities.keys(),
      ])
      for (const productId of changedProductIds) {
        const delta =
          (desiredQuantities.get(productId) ?? 0) -
          (existingQuantities.get(productId) ?? 0)
        if (delta > 0) {
          const reserved = await transaction.product.updateMany({
            where: { id: productId, quantity: { gte: delta } },
            data: {
              quantity: { decrement: delta },
              purchaseCount: { increment: delta },
            },
          })
          if (reserved.count !== 1) throw new InsufficientStock()
        } else if (delta < 0) {
          await transaction.product.update({
            where: { id: productId },
            data: {
              quantity: { increment: Math.abs(delta) },
              purchaseCount: { decrement: Math.abs(delta) },
              isInStock: "in-stock",
            },
          })
        }
      }

      await transaction.product.updateMany({
        where: { id: { in: [...changedProductIds] }, quantity: 0 },
        data: { isInStock: "out-of-stock" },
      })
      await transaction.productOrder.deleteMany({ where: { orderId: order.id } })
      for (const item of validatedItems) {
        await transaction.productOrder.create({
          data: {
            orderId: order.id,
            productId: item.productId,
            quantity: item.quantity,
            price: item.price,
            baseUnitPrice: item.baseUnitPrice,
            weight: item.weight,
            unit: item.unit,
            quantityTotal: String(
              TaxService.roundCurrency(item.price * item.quantity),
            ),
            available: true,
          },
        })
      }
    })
  } catch (error) {
    if (error instanceof OrderEditConflict) {
      return NextResponse.json(
        { message: "The order was confirmed or updated while you were editing" },
        { status: 409 },
      )
    }
    if (error instanceof InsufficientStock) {
      return NextResponse.json(
        { message: "A selected product no longer has enough stock" },
        { status: 409 },
      )
    }
    console.error("Customer order item update failed", error)
    return NextResponse.json(
      { message: "Unable to update order products right now" },
      { status: 500 },
    )
  }

  revalidatePath("/account/order-history")
  revalidatePath(`/account/order-history/${order.orderNumber}`)
  return NextResponse.json({ subtotal, total: grandTotal, amountDue })
}
