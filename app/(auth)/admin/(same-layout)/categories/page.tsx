import prisma from "@/lib/prismadb"
import CategoryManager from "./CategoryManager"

export const dynamic = "force-dynamic"

export default async function AdminCategoriesPage() {
  const rows = await prisma.category.findMany({
    orderBy: { categoryName: "asc" },
    include: { _count: { select: { products: true } } },
  })
  const categories = rows.map(({ _count, ...category }) => ({
    ...category,
    productCount: _count.products,
  }))
  return <CategoryManager categories={categories} />
}
