import prisma from "@/lib/prismadb"
import { CheckoutSchema } from "@/schemas"
import { NextResponse } from "next/server"
import { requireRole, requireUser } from "@/lib/api/authz"

export async function GET(req: Request) {
  try {
    const roleResult = await requireRole(["admin", "supervisor"])
    if (!roleResult.ok) return roleResult.response

    const address = await prisma.shippingAddress.findMany({
      include: {
        orders: true,
      },
    })
    return NextResponse.json(address, { status: 200 })
  } catch (error) {
    return NextResponse.json(
      { message: "Couldnt fetch address" },
      { status: 500 }
    )
  }
}

export async function POST(req: Request) {
  try {
    const userResult = await requireUser()
    if (!userResult.ok) return userResult.response

    const {
      name,
      address,
      email,
      city,
      region,
      country,
      phone,
      deliveryMethod,
      whatsappOptIn,
    } = await req.json()

    const validation = CheckoutSchema.safeParse({
      name,
      address,
      email,
      city,
      region,
      country,
      phone,
      deliveryMethod,
      whatsappOptIn,
    })

    if (!validation.success) {
      return new NextResponse(
        JSON.stringify({ errors: validation.error.issues }),
        { status: 400 }
      )
    }

    const actor = await prisma.user.findUnique({
      where: { email: userResult.email },
      select: { role: true },
    })
    const privileged = actor?.role === "admin" || actor?.role === "supervisor"
    if (!privileged && email !== userResult.email) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const customerAddress = await prisma.shippingAddress.create({
      data: {
        name,
        address,
        email,
        city,
        region,
        country,
        phone,
        deliveryMethod,
        whatsappOptIn,
      },
    })

    return new NextResponse(JSON.stringify(customerAddress), { status: 201 })
  } catch (error) {
    console.error(error) // Use console.error for logging errors to stderr
    return new NextResponse(JSON.stringify({ error: "Server error" }), {
      status: 500,
    })
  }
}
