import type { Prisma } from "@prisma/client"
import type { AdminProduct } from "@/types/admin-product"

export const adminProductSelect = {
  id: true, title: true, slug: true, images: true, imageUrl: true, description: true,
  price: true, discount: true, quantity: true, isInStock: true, categoryName: true,
  partnerId: true,
  variants: {
    select: { id: true, productId: true, price: true, discountedPrice: true, weight: true, unit: true },
  },
} satisfies Prisma.ProductSelect

type Row = Prisma.ProductGetPayload<{ select: typeof adminProductSelect }>

export function toAdminProduct({ partnerId, images, ...row }: Row): AdminProduct & { id: string } {
  return {
    ...row,
    partner: partnerId ? { id: partnerId } : null,
    images: Array.isArray(images)
      ? images.flatMap((image) => {
          if (!image || typeof image !== "object" || Array.isArray(image) ||
              typeof image.url !== "string" || !image.url.trim()) return []
          return [{ url: image.url.trim(), publicId: typeof image.publicId === "string" ? image.publicId : "" }]
        })
      : [],
  }
}
