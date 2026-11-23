// app/api/products/popular/route.ts
import prisma from "@/lib/prismadb"
import { TaxService } from "@/lib/serviceCharge"
import { Product } from "@/types"
import { NextResponse } from "next/server"
import {
  isDatabaseUnavailable,
  logDatabaseFailure,
} from "@/lib/api/database-errors"

export const dynamic = "force-dynamic"
export const revalidate = 0

export async function GET() {
  try {
    const popularProducts = await prisma.product.findMany({
      include: { variants: true, partner: true },
      orderBy: { purchaseCount: "desc" },
      take: 10,
    })

    const productsWithTax = await TaxService.applyTaxToProducts(
      popularProducts as unknown as Product[]
    )

    // return NextResponse.json(popularProducts)
    return NextResponse.json(productsWithTax)
  } catch (error) {
    logDatabaseFailure("Popular products query", error)
    const unavailable = isDatabaseUnavailable(error)
    return NextResponse.json(
      {
        error: unavailable
          ? "Product service is temporarily unavailable"
          : "Failed to fetch popular products",
      },
      { status: unavailable ? 503 : 500 }
    )
  }
}
