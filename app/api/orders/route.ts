import { requireUser } from "@/lib/api/authz"
import { parseJsonWithSchema } from "@/lib/api/validation"
import prisma from "@/lib/prismadb"
import { Prisma } from "@prisma/client"
import { after, NextResponse } from "next/server"
import { parse } from "date-fns" // Make sure date-fns is installed (npm install date-fns)
import { z } from "zod"
import { paymentMatches, verifyPaystackReference } from "@/lib/paystack"
import { TaxService } from "@/lib/serviceCharge"
import { groupProductQuantities, MAX_ORDER_LINES, ORDER_LINE_LIMIT_MESSAGE } from "@/lib/order-limits"
import { CustomerNameSchema } from "@/lib/validations/auth"

const createOrderSchema = z.object({
  referenceNumber: z.string().trim().max(128).optional(),
  orderNumber: z
    .string()
    .regex(/^SG\d{5}[A-Z]\d{2}$/, "Invalid order number"),
  total: z.number().nonnegative(),
  subtotal: z.number().nonnegative(),
  deliveryFee: z.number().nonnegative().optional().default(0),
  deliveryDate: z.string().trim().max(100).optional(),
  specialNotes: z.string().trim().max(1000).optional(),
  userWhatsappOptIn: z
    .object({
      whatsappOptIn: z.boolean().optional(),
    })
    .optional(),
  products: z
    .array(
      z.object({
        item: z.object({
          productId: z.string().regex(/^[a-f\d]{24}$/i, "Invalid product ID"),
          variantId: z
            .string()
            .regex(/^[a-f\d]{24}$/i, "Invalid variant ID")
            .optional(),
          price: z.number().nonnegative(),
          weight: z.number().optional().nullable(),
          unit: z.string().optional().nullable(),
          quantity: z.number().int().positive(),
        }),
        quantity: z.number().int().positive().optional(),
        total: z.union([z.string(), z.number()]).optional(),
      }),
    )
    .min(1, "At least one product is required")
    .max(MAX_ORDER_LINES, ORDER_LINE_LIMIT_MESSAGE),
  shippingAddress: z.object({
    name: CustomerNameSchema,
    email: z.string().email(),
    address: z.string().trim().min(1).max(300),
    city: z.string().trim().min(1).max(100),
    region: z.string().trim().min(1).max(100),
    country: z.string().trim().max(100).optional(),
    phone: z.string().trim().min(7).max(30),
    deliveryMethod: z.string().trim().max(200).optional(),
    deliveryZone: z.string().trim().min(1).max(100).optional(),
  }),
})

export async function GET(req: Request) {
  try {
    const userResult = await requireUser()
    if (!userResult.ok) return userResult.response

    const { searchParams } = new URL(req.url)
    const from = searchParams.get("from")
    const to = searchParams.get("to")
    const status = searchParams.get("status") // Get the status query parameter
    const email = searchParams.get("email") // Get the email query parameter
    const requestedLimit = Number(searchParams.get("limit") ?? 100)
    const limit = Number.isFinite(requestedLimit)
      ? Math.min(Math.max(Math.trunc(requestedLimit), 1), 200)
      : 100

    const actor = await prisma.user.findUnique({
      where: { email: userResult.email },
      select: { id: true, role: true },
    })
    if (!actor) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    const privileged = actor.role === "admin" || actor.role === "supervisor"

    // Build the date filter
    const dateFilter =
      from || to
        ? {
            createdAt: {
              ...(from ? { gte: new Date(from) } : {}),
              ...(to
                ? { lte: new Date(new Date(to).setHours(23, 59, 59, 999)) }
                : {}),
            },
          }
        : {}

    // If status is provided, add it to the filter
    const statusFilter = status ? { status } : {}

    const emailFilter = email
      ? {
          shippingAddress: {
            email,
          },
        }
      : {}

    const ownershipFilter = privileged ? {} : { userId: actor.id }

    // Fetch orders with filters
    const orders = await prisma.order.findMany({
      where: {
        ...dateFilter,
        ...statusFilter, // Apply the status filter if present
        ...emailFilter,
        ...ownershipFilter,
      },
      orderBy: { createdAt: "desc" },
      take: limit,
      include: {
        shippingAddress: true,
        dispatchRider: true,
        products: {
          include: {
            product: {
              include: {
                partner: true,
              },
            },
          },
        },
      },
    })

    // Check if any orders were fetched
    if (orders.length === 0) {
      return NextResponse.json([], { status: 200 })
    }

    // Return fetched orders
    return NextResponse.json(orders, { status: 200 })
  } catch (error) {
    console.error("Error fetching orders:", error)
    return NextResponse.json(
      { message: "Couldn't fetch orders" },
      { status: 500 }
    )
  }
}

// /app/api/orders/route.ts

// export async function GET(req: Request) {
//   /*
//    * =========================================================================================
//    * IMPORTANT NOTE FOR FUTURE IMPROVEMENT:
//    * Your `deliveryDate` is stored as a String (e.g., "Saturday, Apr 12th, 2025").
//    * This prevents efficient date filtering and sorting in the database.
//    * The best long-term solution is to migrate this column to a `DateTime` type in your
//    * `schema.prisma` file. This would allow the filtering logic to be moved back into the
//    * `prisma.order.findMany` call, which is significantly faster and more scalable.
//    * The current implementation is a workaround that filters the data in-memory.
//    * =========================================================================================
//    */
//   try {
//     const { searchParams } = new URL(req.url)

//     const deliveryDateFrom = searchParams.get("deliveryDateFrom")
//     const deliveryDateTo = searchParams.get("deliveryDateTo")
//     const status = searchParams.get("status")
//     const withDispatchRider = searchParams.get("withDispatchRider")

//     // --- Build Where Clause (without date filtering) ---
//     const where: any = {}

//     if (status) {
//       where.status = status
//     }

//     if (withDispatchRider === "true") {
//       where.dispatchRiderId = {
//         not: null,
//       }
//     }

//     // --- Fetch Orders from Database ---
//     const allOrders = await prisma.order.findMany({
//       where,
//       include: {
//         shippingAddress: true,
//         dispatchRider: true,
//         products: {
//           include: {
//             product: true,
//           },
//         },
//       },
//     })

//     // --- Perform Date Filtering In-Memory ---
//     if (deliveryDateFrom && deliveryDateTo) {
//       const fromDate = new Date(deliveryDateFrom)
//       const toDate = new Date(deliveryDateTo)

//       // Set toDate to the end of the day to include all orders on that day
//       toDate.setHours(23, 59, 59, 999)

//       const filteredByDateOrders = allOrders.filter((order) => {
//         // Skip orders that don't have a delivery date
//         if (!order.deliveryDate) {
//           return false
//         }

//         try {
//           // Parse the date string: "Saturday, Apr 12th, 2025"
//           // 1. Remove the ordinal suffix (e.g., "th", "nd")
//           const cleanedDateString = order.deliveryDate.replace(
//             /(\d+)(st|nd|rd|th)/,
//             "$1"
//           )

//           // 2. Parse the cleaned string into a Date object
//           const orderDate = parse(
//             cleanedDateString,
//             "EEEE, MMM d, yyyy",
//             new Date()
//           )

//           // 3. Check if the order's date falls within the selected range
//           return orderDate >= fromDate && orderDate <= toDate
//         } catch (e) {
//           console.error(
//             `Could not parse date string: "${order.deliveryDate}" for order #${order.orderNumber}`,
//             e
//           )
//           return false // Exclude orders with unparseable dates
//         }
//       })

//       return NextResponse.json(filteredByDateOrders, { status: 200 })
//     }

//     // If no date range is provided, return all fetched orders
//     return NextResponse.json(allOrders, { status: 200 })
//   } catch (error) {
//     console.error("Error fetching orders:", error)
//     // Check if the error is a Prisma validation error to give a more specific message
//     if ((error as any).name === "PrismaClientValidationError") {
//       return NextResponse.json(
//         {
//           message: "A data validation error occurred.",
//           error: (error as Error).message,
//         },
//         { status: 400 } // Bad Request
//       )
//     }
//     return NextResponse.json(
//       { message: "Couldn't fetch orders", error: (error as Error).message },
//       { status: 500 }
//     )
//   }
// }

export async function POST(req: Request) {
  try {
    const userResult = await requireUser()
    if (!userResult.ok) return userResult.response

    const parsed = await parseJsonWithSchema(req, createOrderSchema)
    if (!parsed.ok) return parsed.response

    const {
      referenceNumber,
      orderNumber,
      total,
      subtotal,
      shippingAddress,
      deliveryFee,
      deliveryDate,
      specialNotes,
      userWhatsappOptIn,
      products,
    } = parsed.data

    const whatsappOptInBool = Boolean(userWhatsappOptIn?.whatsappOptIn)
    const customerPhone = shippingAddress.phone.startsWith("0")
      ? `+233${shippingAddress.phone.slice(1)}`
      : shippingAddress.phone
    const verifiedWhatsappOptIn = {
      customerPhone,
      whatsappOptIn: whatsappOptInBool,
      timestamp: new Date().toISOString(),
      method: "checkout",
    }

    const user = await prisma.user.findUnique({
      where: { email: userResult.email },
      select: { id: true, role: true, balance: true },
    })
    if (!user) {
      return NextResponse.json({ message: "User not found" }, { status: 404 })
    }
    const privileged = user.role === "admin" || user.role === "supervisor"
    if (!privileged && shippingAddress.email !== userResult.email) {
      return NextResponse.json({ message: "Forbidden" }, { status: 403 })
    }

    // Validate required fields
    if (!shippingAddress || !shippingAddress.address) {
      return new NextResponse(
        JSON.stringify({ message: "Shipping address is incomplete" }),
        {
          status: 400,
          headers: {
            "Content-Type": "application/json",
          },
        }
      )
    }

    if (!products || !Array.isArray(products) || products.length === 0) {
      return new NextResponse(
        JSON.stringify({ message: "Products are required to create an order" }),
        {
          status: 400,
          headers: {
            "Content-Type": "application/json",
          },
        }
      )
    }

    const existingOrder = await prisma.order.findUnique({
      where: { orderNumber },
      select: { id: true, orderNumber: true, userId: true },
    })
    if (existingOrder) {
      if (existingOrder.userId !== user.id) {
        return NextResponse.json({ error: "Order number already exists" }, { status: 409 })
      }
      return NextResponse.json({ id: existingOrder.id, orderNumber: existingOrder.orderNumber }, {
        headers: { "Cache-Control": "no-store, max-age=0" },
      })
    }

    const normalizedDeliveryMethod =
      shippingAddress.deliveryMethod?.trim().toLowerCase() ?? ""
    let validatedDeliveryFee = 0
    if (normalizedDeliveryMethod.startsWith("home delivery")) {
      const deliveryZone = shippingAddress.deliveryZone ?? shippingAddress.city
      const configuredCity = await prisma.citiesWithFees.findFirst({
        where: { city: { equals: deliveryZone, mode: "insensitive" } },
        select: { deliveryFee: true },
      })
      if (!configuredCity) {
        return NextResponse.json(
          { error: "Delivery is not configured for the selected location" },
          { status: 409 },
        )
      }
      validatedDeliveryFee = configuredCity.deliveryFee
    } else {
      const pickupLocation = await prisma.pickupOptions.findFirst({
        where: {
          location: {
            equals: shippingAddress.deliveryMethod ?? "",
            mode: "insensitive",
          },
        },
        select: { id: true },
      })
      if (!pickupLocation) {
        return NextResponse.json(
          { error: "Select a valid delivery or pickup method" },
          { status: 400 },
        )
      }
    }
    if (Math.abs(validatedDeliveryFee - deliveryFee) > 0.01) {
      return NextResponse.json(
        { error: "The delivery fee changed; return to checkout and review your order" },
        { status: 409 },
      )
    }

    // Filter valid products and validate stock
    const validProducts = products.filter((productOrder: any) => {
      const { item } = productOrder

      if (!item || !item.productId) {
        console.warn("Invalid product entry:", productOrder)
        return false
      }

      return true
    })

    if (validProducts.length === 0) {
      return new NextResponse(
        JSON.stringify({ message: "No valid products found in the order" }),
        {
          status: 400,
          headers: {
            "Content-Type": "application/json",
          },
        }
      )
    }

    const productIds = Array.from(
      new Set<string>(validProducts.map((entry: any) => entry.item.productId))
    )
    const [catalogProducts, activeTaxRate] = await Promise.all([
      prisma.product.findMany({
        where: { id: { in: productIds } },
        include: { variants: true },
      }),
      TaxService.getCurrentTaxRate(),
    ])
    const catalogById = new Map(catalogProducts.map((product) => [product.id, product]))
    const reservedQuantities = new Map<string, number>()
    const orderLines: Prisma.ProductOrderCreateManyOrderInput[] = []
    let validatedSubtotal = 0

    for (const entry of validProducts) {
      const catalogProduct = catalogById.get(entry.item.productId)
      const variant = entry.item.variantId
        ? catalogProduct?.variants.find((item) => item.id === entry.item.variantId)
        : null
      const basePrice = variant?.discountedPrice ?? variant?.price ?? catalogProduct?.price
      if (!catalogProduct || basePrice == null) {
        return NextResponse.json({ error: "A selected product is unavailable" }, { status: 409 })
      }
      const serverPrice = TaxService.calculatePriceWithRate(basePrice, activeTaxRate)
      if (Math.abs(serverPrice - entry.item.price) > 0.001) {
        return NextResponse.json({ error: "Product pricing changed; refresh your basket" }, { status: 409 })
      }
      const { productId, quantity, weight, unit } = entry.item
      const lineTotal = TaxService.roundCurrency(serverPrice * quantity)
      validatedSubtotal += lineTotal
      reservedQuantities.set(productId, (reservedQuantities.get(productId) ?? 0) + quantity)
      orderLines.push({
        productId,
        quantity,
        weight,
        unit,
        price: serverPrice,
        baseUnitPrice: basePrice,
        quantityTotal: String(lineTotal),
      })
    }

    validatedSubtotal = TaxService.roundCurrency(validatedSubtotal)
    const validatedPayableTotal = TaxService.roundCurrency(
      validatedSubtotal + validatedDeliveryFee,
    )

    const currentBalance = user.balance ?? 0
    const legacyUnsettledOrders = await prisma.order.findMany({
      where: {
        userId: user.id,
        paymentAction: { not: "paid" },
        status: { not: "cancelled" },
        OR: [{ balanceApplied: false }, { balanceApplied: null }],
      },
      select: { id: true, creditAppliedTotal: true, balanceDeducted: true },
    })
    const legacyCreditReserved = legacyUnsettledOrders.reduce(
      (sum, pendingOrder) =>
        sum +
        ((pendingOrder.creditAppliedTotal ?? 0) > 0
          ? Math.max(0, pendingOrder.balanceDeducted ?? 0)
          : 0),
      0,
    )
    const legacyDebitReserved = legacyUnsettledOrders.some(
      (pendingOrder) => (pendingOrder.creditAppliedTotal ?? 0) < 0,
    )
    const availableBalance =
      currentBalance < 0 && legacyDebitReserved
        ? 0
        : currentBalance > 0
          ? Math.max(0, currentBalance - legacyCreditReserved)
          : currentBalance
    const appliedCredit =
      availableBalance > 0
        ? Math.min(availableBalance, validatedPayableTotal)
        : 0
    const serverUpdatedBalance = TaxService.roundCurrency(
      availableBalance < 0
        ? 0
        : Math.max(0, currentBalance - legacyCreditReserved - appliedCredit),
    )
    const serverAmountDue = TaxService.roundCurrency(
      validatedPayableTotal - appliedCredit +
        (availableBalance < 0 ? Math.abs(availableBalance) : 0),
    )
    if (
      Math.abs(validatedSubtotal - subtotal) > 0.01 ||
      Math.abs(validatedSubtotal - total) > 0.01
    ) {
      return NextResponse.json(
        { error: "Order pricing changed; refresh your basket before checkout" },
        { status: 409 }
      )
    }

    let verifiedPayment:
      | Awaited<ReturnType<typeof verifyPaystackReference>>
      | null = null
    const isCashOnDelivery = referenceNumber === "cash-on-delivery"
    if (!isCashOnDelivery) {
      if (!referenceNumber) {
        return NextResponse.json({ error: "Payment reference is required" }, { status: 400 })
      }
      const referenceInUse = await prisma.order.findFirst({
        where: { referenceNumber },
        select: { id: true },
      })
      if (referenceInUse) {
        return NextResponse.json({ error: "Payment reference already used" }, { status: 409 })
      }
      verifiedPayment = await verifyPaystackReference(referenceNumber)
      if (!paymentMatches({
        transaction: verifiedPayment,
        expectedAmount: serverAmountDue,
        expectedEmail: userResult.email,
      })) {
        return NextResponse.json({ error: "Payment details do not match this order" }, { status: 400 })
      }
    }

    const stockGroups = groupProductQuantities(reservedQuantities)

    // Reserve stock and create the order atomically.
    const order = await prisma.$transaction(async (tx) => {
      const reservedBalance = await tx.user.updateMany({
        where: { id: user.id, balance: currentBalance },
        data: { balance: serverUpdatedBalance },
      })
      if (reservedBalance.count !== 1) {
        throw new Error("BALANCE_CHANGED")
      }
      if (legacyUnsettledOrders.length > 0) {
        await tx.order.updateMany({
          where: {
            id: { in: legacyUnsettledOrders.map((pendingOrder) => pendingOrder.id) },
            OR: [{ balanceApplied: false }, { balanceApplied: null }],
          },
          data: { balanceApplied: true },
        })
      }

      for (const [quantity, ids] of stockGroups) {
        const reserved = await tx.product.updateMany({
          where: {
            id: { in: ids },
            quantity: { gte: quantity },
          },
          data: {
            quantity: { decrement: quantity },
            purchaseCount: { increment: quantity },
          },
        })
        if (reserved.count !== ids.length) {
          throw new Error("INSUFFICIENT_STOCK")
        }
      }

      await tx.product.updateMany({
        where: { id: { in: productIds }, quantity: 0 },
        data: { isInStock: "out-of-stock" },
      })

      const shippingAddressRecord = await tx.shippingAddress.create({
        select: { id: true },
        data: {
          name: shippingAddress.name,
          email: shippingAddress.email,
          address: shippingAddress.address,
          city: shippingAddress.city,
          region: shippingAddress.region,
          country: shippingAddress.country || "",
          phone: shippingAddress.phone,
          deliveryMethod: shippingAddress.deliveryMethod || "Not Specified",
          userId: user.id,
        },
      })

      return tx.order.create({
        data: {
          orderNumber,
          referenceNumber: referenceNumber ?? "cash-on-delivery",
          cardType: verifiedPayment?.cardType ?? null,
          last4Digits: verifiedPayment?.last4Digits ?? null,
          paymentMode: isCashOnDelivery ? "cash" : verifiedPayment?.channel ?? "Unknown",
          paymentAction: isCashOnDelivery ? "pending" : "paid",
          total: validatedSubtotal,
          subtotal: validatedSubtotal,
          deliveryFee: validatedDeliveryFee,
          deliveryDate,
          specialNotes,
          updatedOrderTotal: serverAmountDue,
          remainingAmount: serverAmountDue,
          userWhatsappOptIn: verifiedWhatsappOptIn,
          updatedBalance: serverUpdatedBalance,
          balanceDeducted: appliedCredit,
          balanceApplied: true,
          creditAppliedTotal: availableBalance,
          whatsappOptIn: whatsappOptInBool,
          userId: user.id,
          shippingAddressId: shippingAddressRecord.id,
          products: { createMany: { data: orderLines } },
        },
        select: { id: true, orderNumber: true },
      })
    }, { maxWait: 3_000, timeout: 15_000 })

    if (process.env.TWILIO_NEW_ORDER_TEMPLATE_SID?.trim()) {
      after(async () => {
        try {
          const { sendNewOrderAlert } = await import("@/lib/twilio/new-order-alert")
          await sendNewOrderAlert(order.orderNumber)
        } catch {
          console.warn("Could not prepare new-order WhatsApp alert", { orderNumber: order.orderNumber })
        }
      })
    }

    return NextResponse.json(order, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    })
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      (error.code === "P2028" || error.code === "P2034")
    ) {
      console.warn("Checkout transaction interrupted", { code: error.code })
      return NextResponse.json(
        { error: "The order could not be saved right now. Retry here to check the same order." },
        { status: 503 },
      )
    }
    console.error("Error creating order:", error)
    if (error instanceof Error && error.message === "BALANCE_CHANGED") {
      return NextResponse.json(
        { error: "Your account balance changed; review the order and try again" },
        { status: 409 },
      )
    }
    if (error instanceof Error && error.message === "INSUFFICIENT_STOCK") {
      return NextResponse.json(
        { error: "One or more products no longer have sufficient stock" },
        { status: 409 }
      )
    }
    return new NextResponse(
      JSON.stringify({ message: "Couldn't create order" }),
      {
        status: 500,
        headers: {
          "Content-Type": "application/json",
        },
      }
    )
  }
}
