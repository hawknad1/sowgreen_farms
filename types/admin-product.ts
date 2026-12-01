import type { Product } from "@/types"

export type AdminProduct = Pick<
  Product,
  "title" | "slug" | "images" | "imageUrl" | "description" | "price" |
  "discount" | "quantity" | "isInStock" | "categoryName" | "variants"
> & {
  partner?: { id: string } | null
}
