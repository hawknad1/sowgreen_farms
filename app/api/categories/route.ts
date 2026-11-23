import prisma from "@/lib/prismadb"
import { TaxService } from "@/lib/serviceCharge"
// import { applyTaxToProducts } from "@/lib/serviceCharge"
import { Product } from "@/types"
import { NextRequest, NextResponse } from "next/server"
import { requireRole } from "@/lib/api/authz"
import { parseJsonWithSchema } from "@/lib/api/validation"
import { categoryLink, createCategorySchema } from "@/lib/validations/category"
import {
  isDatabaseUnavailable,
  logDatabaseFailure,
} from "@/lib/api/database-errors"

export async function GET(req: NextRequest) {
  try {
    const categories = await prisma.category.findMany({
      include: {
        products: {
          include: {
            partner: true,
          },
        },
      },
    })
    // const appliedTax = applyTaxToProducts(categories as unknown as any[])

    const productsWithTax = await TaxService.applyTaxToProducts(
      categories as unknown as any[]
    )

    const response = NextResponse.json(productsWithTax, { status: 200 })
    response.headers.set(
      "Access-Control-Allow-Origin",
      "https://sowgreen-farms.vercel.app"
    )
    response.headers.set("Access-Control-Allow-Methods", "GET, OPTIONS")

    return response
  } catch (error) {
    logDatabaseFailure("Categories query", error)
    const unavailable = isDatabaseUnavailable(error)
    return NextResponse.json(
      {
        error: unavailable
          ? "Category service is temporarily unavailable"
          : "Couldn't fetch categories",
      },
      { status: unavailable ? 503 : 500 }
    )
  }
}

// export async function GET(req: NextRequest) {
//   try {
//     const categories = await prisma.category.findMany({
//       include: {
//         products: {
//           include: {
//             partner: true,
//             variants: true,
//           },
//         },
//       },
//     })

//     // Extract and flatten all products from all categories
//     const allProducts = categories.flatMap((category) => category.products)

//     // Apply tax to all products
//     const productsWithTax = TaxService.applyTaxToProducts(
//       allProducts as unknown as Product[]
//     )

//     const response = NextResponse.json(productsWithTax, { status: 200 })
//     response.headers.set(
//       "Access-Control-Allow-Origin",
//       "https://sowgreen-farms.vercel.app"
//     )
//     response.headers.set("Access-Control-Allow-Methods", "GET, OPTIONS")

//     return response
//   } catch (error) {
//     console.error("Error fetching categories:", error)
//     return NextResponse.json(
//       { message: "Couldn't fetch categories" },
//       { status: 500 }
//     )
//   }
// }

export async function POST(req: NextRequest) {
  const roleResult = await requireRole(["admin", "supervisor"])
  if (!roleResult.ok) return roleResult.response

  const parsed = await parseJsonWithSchema(req, createCategorySchema)
  if (!parsed.ok) return parsed.response
  const { categoryName, imageUrl, link, href } = parsed.data
  try {
    const newCategory = await prisma.category.create({
      data: {
        categoryName,
        imageUrl,
        link: link || categoryLink(categoryName),
        href: href || null,
      },
      include: { _count: { select: { products: true } } },
    })
    return NextResponse.json(newCategory, { status: 201 })
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "P2002") {
      return NextResponse.json({ error: "A category with this name already exists" }, { status: 409 })
    }
    logDatabaseFailure("Category creation", error)
    const unavailable = isDatabaseUnavailable(error)
    return NextResponse.json(
      {
        error: unavailable
          ? "Category service is temporarily unavailable"
          : "Couldn't create category",
      },
      { status: unavailable ? 503 : 500 }
    )
  }
}
