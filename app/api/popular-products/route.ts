import prisma from "@/lib/prismadb"
// import { applyTaxToProducts } from "@/lib/serviceCharge"
import { Product } from "@/types"
import { NextResponse } from "next/server"
import { requireRole } from "@/lib/api/authz"
import { TaxService } from "@/lib/serviceCharge"

export async function GET(req: Request) {
  try {
    const popularProducts = await prisma.product.findMany({
      include: { variants: true },
      orderBy: { purchaseCount: "desc" },
      take: 10, // Limit to top 10, adjust as needed
    })

    const productsWithTax = await TaxService.applyTaxToProducts(
      popularProducts as unknown as Product[]
    )
    return NextResponse.json(productsWithTax, { status: 200 })
  } catch (error) {
    return NextResponse.json(
      { error: "Failed to retrieve popular products" },
      { status: 500 }
    )
  }
}

export async function POST(request: Request) {
  try {
    const roleResult = await requireRole(["admin", "supervisor"])
    if (!roleResult.ok) return roleResult.response

    const { productIds } = await request.json()

    for (const productId of productIds) {
      await prisma.product.update({
        where: { id: productId },
        data: { purchaseCount: { increment: 1 } },
      })
    }

    return NextResponse.json({ message: "Purchase counts updated" })
  } catch (error) {
    console.error("Error updating purchase counts:", error)
    return NextResponse.json(
      { error: "Failed to update purchase counts" },
      { status: 500 }
    )
  }
}
