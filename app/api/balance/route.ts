import { requireRole } from "@/lib/api/authz"
import { parseJsonWithSchema } from "@/lib/api/validation"
import prisma from "@/lib/prismadb"
import { NextResponse } from "next/server"
import { z } from "zod"
import { customerUserFields } from "@/lib/api/customer-fields"

const identifierFields = {
  email: z.string().email().optional(),
  phone: z.string().min(7).optional(),
}

const postSchema = z
  .object({
    ...identifierFields,
    amount: z.number().positive("amount must be greater than 0"),
  })
  .refine((value) => Boolean(value.email || value.phone), {
    message: "email or phone is required",
  })

const putSchema = z
  .object({
    ...identifierFields,
    updatedBalance: z.number().min(0, "updatedBalance must be non-negative"),
  })
  .refine((value) => Boolean(value.email || value.phone), {
    message: "email or phone is required",
  })

export async function POST(req: Request) {
  try {
    const roleResult = await requireRole(["admin", "supervisor"])
    if (!roleResult.ok) return roleResult.response

    const parsed = await parseJsonWithSchema(req, postSchema)
    if (!parsed.ok) {
      return parsed.response
    }
    const { email, phone, amount } = parsed.data

    const user = await prisma.user.findFirst({
      where: {
        OR: [{ email: email ?? undefined }, { phone: phone ?? undefined }],
      },
    })

    if (!user) {
      return NextResponse.json({ message: "User not found" }, { status: 404 })
    }

    const updatedUser = await prisma.user.update({
      where: { id: user.id },
      data: {
        balance: {
          increment: amount,
        },
      },
      select: customerUserFields,
    })

    return NextResponse.json(
      { message: "Balance updated successfully", user: updatedUser },
      { status: 200 }
    )
  } catch (error) {
    console.error("Error updating balance:", error)
    return NextResponse.json(
      { message: "Internal server error" },
      { status: 500 }
    )
  }
}

// export async function PUT(req: Request) {
//   try {
//     const { updatedBalance, email, phone } = await req.json()

//     if ((!email && !phone) || typeof updatedBalance !== "number") {
//       return NextResponse.json({ message: "Invalid input" }, { status: 400 })
//     }

//     // Find the user by email or phone
//     const user = await prisma.user.findFirst({
//       where: {
//         OR: [{ email: email ?? undefined }, { phone: phone ?? undefined }],
//       },
//     })

//     if (!user) {
//       return NextResponse.json({ message: "User not found" }, { status: 404 })
//     }

//     // Update the user's balance
//     const updatedUser = await prisma.user.update({
//       where: { id: user.id },
//       data: {
//         balance: parseFloat(updatedBalance.toFixed(2)),
//       },
//     })

//     return NextResponse.json(
//       { message: "Balance updated successfully", user: updatedUser },
//       { status: 200 }
//     )
//   } catch (error) {
//     console.error("Error updating balance:", error)
//     return NextResponse.json(
//       { message: "Internal server error" },
//       { status: 500 }
//     )
//   }
// }

export async function PUT(req: Request) {
  try {
    const roleResult = await requireRole(["admin", "supervisor"])
    if (!roleResult.ok) return roleResult.response

    const parsed = await parseJsonWithSchema(req, putSchema)
    if (!parsed.ok) {
      return parsed.response
    }
    const { updatedBalance, email, phone } = parsed.data

    const user = await prisma.user.findFirst({
      where: {
        OR: [{ email: email ?? undefined }, { phone: phone ?? undefined }],
      },
    })

    if (!user) {
      return NextResponse.json({ message: "User not found" }, { status: 404 })
    }

    const updatedUser = await prisma.user.update({
      where: { id: user.id },
      data: {
        balance: parseFloat(updatedBalance.toFixed(2)),
      },
      select: customerUserFields,
    })

    return NextResponse.json(
      { message: "Balance updated successfully", user: updatedUser },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store, max-age=0", // Disable caching
        },
      }
    )
  } catch (error) {
    console.error("Error updating balance:", error)
    return NextResponse.json(
      { message: "Internal server error" },
      { status: 500 }
    )
  }
}
