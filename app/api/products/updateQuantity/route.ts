// app/api/products/updateQuantity/route.ts
import { NextResponse } from "next/server"
import prisma from "@/lib/prismadb"
import { requireRole } from "@/lib/api/authz"

// export async function POST(request: Request) {
//   try {
//     const {
//       products,
//     }: { products: { item: { id: string }; quantity: number }[] } =
//       await request.json()

//     if (!products || !Array.isArray(products)) {
//       return NextResponse.json(
//         { error: "Invalid request body" },
//         { status: 400 }
//       )
//     }

//     for (const orderProduct of products) {
//       const { item, quantity } = orderProduct

//       if (!item?.id) {
//         console.error("Missing productId in request:", orderProduct)
//         return NextResponse.json(
//           { error: "productId is required for each product" },
//           { status: 400 }
//         )
//       }

//       const product = await prisma.product.findUnique({
//         where: { id: item.id },
//         select: { quantity: true },
//       })

//       if (product) {
//         if (product.quantity >= quantity) {
//           const updatedQuantity = product.quantity - quantity

//           // Determine the new isInStock status
//           const isInStock = updatedQuantity > 0 ? "in-stock" : "out-of-stock"

//           // Update the product with new quantity and isInStock status
//           await prisma.product.update({
//             where: { id: item.id },
//             data: {
//               quantity: updatedQuantity,
//               isInStock: isInStock, // Update isInStock based on the new quantity
//             },
//           })
//         } else {
//           throw new Error(`Insufficient stock for product with ID: ${item.id}`)
//         }
//       } else {
//         throw new Error(`Product with ID: ${item.id} not found`)
//       }
//     }

//     return NextResponse.json({
//       message: "Product quantities updated successfully",
//     })
//   } catch (error) {
//     console.error("Error updating quantities:", error)
//     return NextResponse.json(
//       { error: "Failed to update product quantities" },
//       { status: 500 }
//     )
//   }
// }

export async function POST(request: Request) {
  try {
    const roleResult = await requireRole(["admin", "supervisor"])
    if (!roleResult.ok) return roleResult.response

    const { products } = await request.json()

    if (!Array.isArray(products)) {
      return NextResponse.json({ error: "Products must be an array" }, { status: 400 })
    }
    if (products.length === 0) {
      return NextResponse.json({ message: "No products to update" })
    }

    const normalized = products.map((entry: any, index: number) => {
      const productId = entry?.item?.productId
      const quantity = entry?.quantity

      if (!productId) {
        throw new Error(`Product at index ${index} is missing productId`)
      }
      if (typeof quantity !== "number" || quantity < 1) {
        throw new Error(`Product at index ${index} has invalid quantity`)
      }

      return { productId, quantity }
    })

    const requiredByProduct = normalized.reduce<Record<string, number>>((acc, current) => {
      acc[current.productId] = (acc[current.productId] ?? 0) + current.quantity
      return acc
    }, {})

    const productIds = Object.keys(requiredByProduct)
    const productsInDb = await prisma.product.findMany({
      where: { id: { in: productIds } },
      select: { id: true, title: true, quantity: true },
    })

    const productMap = new Map(productsInDb.map((product) => [product.id, product]))
    for (const productId of productIds) {
      const product = productMap.get(productId)
      if (!product) {
        return NextResponse.json({ error: `Product ${productId} not found` }, { status: 404 })
      }

      const required = requiredByProduct[productId]
      if (product.quantity < required) {
        return NextResponse.json(
          {
            error: `Insufficient stock for ${product.title}`,
            available: product.quantity,
            requested: required,
          },
          { status: 400 }
        )
      }
    }

    await prisma.$transaction(
      productIds.map((productId) => {
        const product = productMap.get(productId)!
        const newQuantity = product.quantity - requiredByProduct[productId]
        return prisma.product.update({
          where: { id: productId },
          data: {
            quantity: newQuantity,
            isInStock: newQuantity > 0 ? "in-stock" : "out-of-stock",
          },
        })
      })
    )

    return NextResponse.json({
      message: "Product quantities updated successfully",
      updated: productIds.length,
    })
  } catch (error: any) {
    return NextResponse.json(
      {
        error: "Failed to update product quantities",
        details: error?.message,
      },
      { status: 500 }
    )
  }
}

// export async function POST(request: Request) {
//   try {
//     const {
//       products,
//     }: {
//       products: {
//         item: { productId: string; product: any }
//         quantity: number
//       }[]
//     } = await request.json()

//     if (!products || !Array.isArray(products)) {
//       return NextResponse.json(
//         { error: "Invalid request body" },
//         { status: 400 }
//       )
//     }

//     for (const orderProduct of products) {
//       const { item, quantity } = orderProduct

//       if (!item?.productId) {
//         console.error("Missing productId in request:", orderProduct)
//         return NextResponse.json(
//           { error: "productId is required for each product" },
//           { status: 400 }
//         )
//       }

//       const product = await prisma.product.findUnique({
//         where: { id: item.productId },
//         select: { quantity: true },
//       })

//       if (product) {
//         if (product.quantity >= quantity) {
//           const updatedQuantity = product.quantity - quantity

//           // Determine the new isInStock status
//           const isInStock = updatedQuantity > 0 ? "in-stock" : "out-of-stock"

//           // Update the product with new quantity and isInStock status
//           await prisma.product.update({
//             where: { id: item.productId },
//             data: {
//               quantity: updatedQuantity,
//               isInStock: isInStock, // Update isInStock based on the new quantity
//             },
//           })
//         } else {
//           throw new Error(
//             `Insufficient stock for product with ID: ${item.productId}`
//           )
//         }
//       } else {
//         throw new Error(`Product with ID: ${item.productId} not found`)
//       }
//     }

//     return NextResponse.json({
//       message: "Product quantities updated successfully",
//     })
//   } catch (error) {
//     console.error("Error updating quantities:", error)
//     return NextResponse.json(
//       { error: "Failed to update product quantities" },
//       { status: 500 }
//     )
//   }
// }
