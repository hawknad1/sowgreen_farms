// app/api/products/updatePurchaseCount/route.ts
import { parseJsonWithSchema } from "@/lib/api/validation"
import prisma from "@/lib/prismadb"
import { NextResponse } from "next/server"
import { z } from "zod"
import { requireRole } from "@/lib/api/authz"

const bodySchema = z.object({
  products: z
    .array(
      z.object({
        item: z.object({
          productId: z.string().min(1),
          quantity: z.number().int().positive(),
        }),
      })
    )
    .min(1),
})

type PurchaseCountProduct = z.infer<typeof bodySchema>["products"][number]

// export async function POST(request: Request) {
//   try {
//     const { productIds, productQuantity } = await request.json()
//     await Promise.all(
//       productIds.map((productId: string) =>
//         prisma.product.update({
//           where: { id: productId },
//           data: { purchaseCount: { increment: productQuantity } },
//         })
//       )
//     )

//     return NextResponse.json({ message: "Purchase counts updated" })
//   } catch (error) {
//     console.error("Error updating purchase counts:", error)
//     return NextResponse.json(
//       { error: "Failed to update purchase counts" },
//       { status: 500 }
//     )
//   }
// }

export async function POST(request: Request) {
  try {
    const roleResult = await requireRole(["admin", "supervisor"])
    if (!roleResult.ok) return roleResult.response

    const parsed = await parseJsonWithSchema(request, bodySchema)
    if (!parsed.ok) return parsed.response
    const { products } = parsed.data

    await Promise.all(
      products.map(async (product: PurchaseCountProduct) => {
        const { item } = product
        const { productId, quantity } = item

        await prisma.product.update({
          where: { id: productId },
          data: { purchaseCount: { increment: quantity } },
        })
      })
    )

    return NextResponse.json({
      message: "Purchase counts updated successfully",
    })
  } catch (error) {
    console.error("Error updating purchase counts:", error)
    return NextResponse.json(
      { error: "Failed to update purchase counts" },
      { status: 500 }
    )
  }
}
