import { notFound, redirect } from "next/navigation"
import AdminProductDetailCard from "@/components/admin/AdminProductDetailCard"
import { requireRole } from "@/lib/api/authz"
import prisma from "@/lib/prismadb"
import { adminProductSelect, toAdminProduct } from "@/lib/admin-product"

export default async function AdminProductDetail({ params }: { params: Promise<{ slug: string }> }) {
  const access = await requireRole(["admin", "supervisor"])
  if (!access.ok) redirect(access.response.status === 401 ? "/sign-in" : "/")

  const { slug } = await params
  const row = await prisma.product.findUnique({
    where: { slug },
    select: adminProductSelect,
  })
  if (!row) notFound()

  return <AdminProductDetailCard product={toAdminProduct(row)} />
}
