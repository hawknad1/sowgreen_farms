import { notFound, redirect } from "next/navigation"
import AdminProductDetailCard from "@/components/admin/AdminProductDetailCard"
import { requireRole } from "@/lib/api/authz"
import prisma from "@/lib/prismadb"
import type { AdminProduct } from "@/types/admin-product"

export default async function AdminProductDetail({ params }: { params: Promise<{ slug: string }> }) {
  const access = await requireRole(["admin", "supervisor"])
  if (!access.ok) redirect(access.response.status === 401 ? "/sign-in" : "/")

  const { slug } = await params
  const row = await prisma.product.findUnique({
    where: { slug },
    select: {
      title: true, slug: true, images: true, imageUrl: true, description: true,
      price: true, discount: true, quantity: true, isInStock: true, categoryName: true,
      partner: { select: { id: true } },
      variants: {
        select: { id: true, productId: true, price: true, discountedPrice: true, weight: true, unit: true },
      },
    },
  })
  if (!row) notFound()

  const images = Array.isArray(row.images)
    ? row.images.flatMap((image) => {
        if (!image || typeof image !== "object" || Array.isArray(image) ||
            typeof image.url !== "string" || !image.url.trim()) return []
        return [{ url: image.url.trim(), publicId: typeof image.publicId === "string" ? image.publicId : "" }]
      })
    : []
  const product: AdminProduct = { ...row, images }

  return <AdminProductDetailCard product={product} />
}
