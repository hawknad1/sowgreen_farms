import { requireUser } from "@/lib/api/authz"
import { parseJsonWithSchema } from "@/lib/api/validation"
import prisma from "@/lib/prismadb"
import { TaxService } from "@/lib/serviceCharge"
import { calculateReservedAmountDue } from "@/lib/order-balance"
import { isOrderWriteConflict, nextOrderVersion, OrderWriteConflict } from "@/lib/order-write"
import { revalidatePath } from "next/cache"
import { NextResponse } from "next/server"
import { z } from "zod"

const schema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("home"),
    address: z.string().trim().min(3).max(250),
    city: z.string().trim().min(1).max(100),
    region: z.string().trim().min(1).max(100),
    deliveryDate: z.string().trim().min(1).max(100),
  }),
  z.object({
    type: z.literal("pickup"),
    pickupLocation: z.string().trim().min(1).max(150),
    deliveryDate: z.string().trim().min(1).max(100),
  }),
])

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const userResult = await requireUser()
  if (!userResult.ok) return userResult.response
  const parsed = await parseJsonWithSchema(request, schema)
  if (!parsed.ok) return parsed.response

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
      updatedAt: true,
      paymentAction: true,
      total: true,
      subtotal: true,
      creditAppliedTotal: true,
      balanceDeducted: true,
      shippingAddressId: true,
    },
  })
  if (!order) {
    return NextResponse.json({ message: "Order not found" }, { status: 404 })
  }
  if (!order.shippingAddressId) {
    return NextResponse.json(
      { message: "This order does not have an editable delivery address" },
      { status: 409 },
    )
  }
  if (order.status !== "processing" || order.paymentAction === "paid") {
    return NextResponse.json(
      { message: "Delivery can no longer be changed for this order" },
      { status: 409 },
    )
  }

  let deliveryFee = 0
  let deliveryMethod: string
  if (parsed.data.type === "home") {
    const city = await prisma.citiesWithFees.findFirst({
      where: {
        city: { equals: parsed.data.city, mode: "insensitive" },
        region: { equals: parsed.data.region, mode: "insensitive" },
      },
      select: { deliveryFee: true },
    })
    if (!city) {
      return NextResponse.json(
        { message: "Home delivery is not configured for that city" },
        { status: 409 },
      )
    }
    deliveryFee = TaxService.roundCurrency(city.deliveryFee)
    deliveryMethod = "Home Delivery"
  } else {
    const pickup = await prisma.pickupOptions.findFirst({
      where: {
        location: { equals: parsed.data.pickupLocation, mode: "insensitive" },
      },
      select: { location: true },
    })
    if (!pickup) {
      return NextResponse.json(
        { message: "That pickup location is no longer available" },
        { status: 409 },
      )
    }
    deliveryMethod = `pickup-${pickup.location}`
  }

  const subtotal = order.total ?? order.subtotal ?? 0
  const grandTotal = TaxService.roundCurrency(subtotal + deliveryFee)
  const amountDue = calculateReservedAmountDue(
    grandTotal,
    order.creditAppliedTotal,
    order.balanceDeducted,
  )

  try {
    await prisma.$transaction(async (transaction) => {
      const updated = await transaction.order.updateMany({
        where: {
          id: order.id,
          userId: actor.id,
          status: "processing",
          updatedAt: order.updatedAt,
        },
        data: {
          deliveryFee,
          deliveryMethod,
          deliveryDate: parsed.data.deliveryDate,
          updatedOrderTotal: amountDue,
          remainingAmount: amountDue,
          updatedAt: nextOrderVersion(order.updatedAt),
        },
      })
      if (updated.count !== 1) throw new OrderWriteConflict()

      await transaction.shippingAddress.update({
        where: { id: order.shippingAddressId! },
        data:
          parsed.data.type === "home"
            ? {
                address: parsed.data.address,
                city: parsed.data.city,
                region: parsed.data.region,
                deliveryMethod,
              }
            : { deliveryMethod },
      })
    })
  } catch (error) {
    if (isOrderWriteConflict(error)) {
      return NextResponse.json(
        { message: "The order was confirmed or updated while you were editing" },
        { status: 409 },
      )
    }
    console.error("Customer delivery update failed", error)
    return NextResponse.json(
      { message: "Unable to update delivery right now" },
      { status: 500 },
    )
  }

  revalidatePath("/account/order-history")
  revalidatePath(`/account/order-history/${order.orderNumber}`)
  return NextResponse.json({ deliveryMethod, deliveryFee, total: grandTotal, amountDue })
}
