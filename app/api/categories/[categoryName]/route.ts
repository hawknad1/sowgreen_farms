import prisma from "@/lib/prismadb"
import { TaxService } from "@/lib/serviceCharge"
// import { applyTaxToProducts } from "@/lib/serviceCharge"
import { Product } from "@/types"
import { NextRequest, NextResponse } from "next/server"
import { requireRole } from "@/lib/api/authz"
import { parseJsonWithSchema } from "@/lib/api/validation"
import { categoryLink, updateCategorySchema } from "@/lib/validations/category"
import { isDatabaseUnavailable, logDatabaseFailure } from "@/lib/api/database-errors"

// export async function GET(
//   req: NextRequest,
//   { params }: { params: { categoryName: string } }
// ) {
//   try {
//     const catName = params.categoryName
//     const category = await prisma.category.findMany({
//       where: { categoryName: catName },
//       include: {
//         products: { include: { variants: true, partner: true } },
//       },
//     })
//     const response = NextResponse.json(category)
//     response.headers.set(
//       "Access-Control-Allow-Origin",
//       "https://sowgreen-farms.vercel.app"
//     )
//     response.headers.set("Access-Control-Allow-Methods", "GET, OPTIONS")
//     return response
//   } catch (error) {
//     return NextResponse.json({ message: "couldnt fetch category!" })
//   }
// }

export async function GET(
  req: NextRequest,
  props: { params: Promise<{ categoryName: string }> }
) {
  const params = await props.params

  try {
    const catName = params.categoryName
    const categories = await prisma.category.findMany({
      where: { categoryName: catName },
      include: {
        products: {
          include: {
            variants: true,
            partner: true,
          },
        },
      },
    })

    // Apply tax to products within each category - AWAIT the async calls
    const categoryWithTaxedProducts = await Promise.all(
      categories.map(async (cat) => ({
        ...cat,
        products: await TaxService.applyTaxToProducts(
          cat.products as unknown as Product[]
        ),
      }))
    )

    const response = NextResponse.json(categoryWithTaxedProducts)
    response.headers.set(
      "Access-Control-Allow-Origin",
      "https://sowgreen-farms.vercel.app"
    )
    response.headers.set("Access-Control-Allow-Methods", "GET, OPTIONS")
    return response
  } catch (error) {
    console.error("Error fetching category:", error)
    return NextResponse.json(
      { message: "Couldn't fetch category!" },
      { status: 500 }
    )
  }
}

// export async function GET(
//   req: NextRequest,
//   { params }: { params: { categoryName: string } }
// ) {
//   try {
//     const catName = params.categoryName
//     const category = await prisma.category.findMany({
//       where: { categoryName: catName },
//       include: {
//         products: {
//           include: {
//             variants: true,
//             partner: true,
//           },
//         },
//       },
//     })

//     // const productsWithTax = await TaxService.applyTaxToProducts(products)

//     // Apply tax to products within each category
//     const categoryWithTaxedProducts = category.map((cat) => ({
//       ...cat,
//       // products: applyTaxToProducts(cat.products as unknown as Product[]),
//       products: TaxService.applyTaxToProducts(
//         cat.products as unknown as Product[]
//       ),
//     }))

//     const response = NextResponse.json(categoryWithTaxedProducts)
//     response.headers.set(
//       "Access-Control-Allow-Origin",
//       "https://sowgreen-farms.vercel.app"
//     )
//     response.headers.set("Access-Control-Allow-Methods", "GET, OPTIONS")
//     return response
//   } catch (error) {
//     console.error("Error fetching category:", error)
//     return NextResponse.json(
//       { message: "Couldn't fetch category!" },
//       { status: 500 }
//     )
//   }
// }

// export async function PUT(
//   req: NextRequest,
//   { params }: { params: { id: string } }
// ) {
//   const { title, description, price, image, categoryName } = await req.json()
//   const id = params.id
//   try {
//     const product = await prisma.product.update({
//       where: { id },
//       data: {
//         title,
//         categoryName,
//         description,
//         image,
//         price,
//       },
//     })
//     return NextResponse.json(product)
//   } catch (error) {
//     return NextResponse.json({ message: "Error editing product" })
//   }
// }

export async function PATCH(req: NextRequest, props: { params: Promise<{ categoryName: string }> }) {
  const roleResult = await requireRole(["admin", "supervisor"])
  if (!roleResult.ok) return roleResult.response

  const parsed = await parseJsonWithSchema(req, updateCategorySchema)
  if (!parsed.ok) return parsed.response
  const { categoryName: currentName } = await props.params
  const nextName = parsed.data.categoryName ?? currentName

  try {
    const category = await prisma.category.update({
      where: { categoryName: currentName },
      data: {
        ...parsed.data,
        ...(parsed.data.categoryName && !parsed.data.link
          ? { link: categoryLink(nextName) }
          : {}),
      },
      include: { _count: { select: { products: true } } },
    })
    return NextResponse.json(category)
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "P2002") {
      return NextResponse.json({ error: "A category with this name already exists" }, { status: 409 })
    }
    if (error instanceof Error && "code" in error && error.code === "P2025") {
      return NextResponse.json({ error: "Category not found" }, { status: 404 })
    }
    logDatabaseFailure("Category update", error)
    return NextResponse.json(
      { error: isDatabaseUnavailable(error) ? "Category service is temporarily unavailable" : "Couldn't update category" },
      { status: isDatabaseUnavailable(error) ? 503 : 500 }
    )
  }
}

export async function DELETE(req: NextRequest, props: { params: Promise<{ categoryName: string }> }) {
  const roleResult = await requireRole(["admin", "supervisor"])
  if (!roleResult.ok) return roleResult.response

  const params = await props.params
  const catName = params.categoryName

  try {
    const category = await prisma.category.findUnique({
      where: { categoryName: catName },
      select: { _count: { select: { products: true } } },
    })
    if (!category) return NextResponse.json({ error: "Category not found" }, { status: 404 })
    if (category._count.products > 0) {
      return NextResponse.json(
        { error: "Move or remove this category's products before deleting it" },
        { status: 409 }
      )
    }
    await prisma.category.delete({ where: { categoryName: catName } })
    return NextResponse.json({
      message: "Category deleted successfully",
    })
  } catch (error) {
    logDatabaseFailure("Category deletion", error)
    return NextResponse.json(
      { error: isDatabaseUnavailable(error) ? "Category service is temporarily unavailable" : "Couldn't delete category" },
      { status: isDatabaseUnavailable(error) ? 503 : 500 }
    )
  }
}
