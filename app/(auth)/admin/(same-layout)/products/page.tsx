import { redirect } from "next/navigation"
import { requireRole } from "@/lib/api/authz"
import prisma from "@/lib/prismadb"
import { adminProductSelect, toAdminProduct } from "@/lib/admin-product"
import ProductDataTable from "./data-table"

const pageSize = 10

export default async function AdminProducts({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; q?: string; sort?: string }>
}) {
  const access = await requireRole(["admin", "supervisor"])
  if (!access.ok) redirect(access.response.status === 401 ? "/sign-in" : "/")

  const params = await searchParams
  const query = typeof params.q === "string" ? params.q.trim().slice(0, 120) : ""
  const sort = params.sort === "desc" ? "desc" : "asc"
  const requested = Number(params.page)
  const page = Number.isSafeInteger(requested) && requested > 0 && requested <= 1000000 ? requested : 1
  const where = query ? { title: { contains: query, mode: "insensitive" as const } } : {}

  const [rows, total] = await Promise.all([
    prisma.product.findMany({
      where,
      orderBy: { title: sort },
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: adminProductSelect,
    }),
    prisma.product.count({ where }),
  ])

  const pages = Math.max(1, Math.ceil(total / pageSize))
  if (page > pages) {
    redirect("/admin/products?" + new URLSearchParams({ page: String(pages), q: query, sort }))
  }

  return (
    <ProductDataTable
      products={rows.map(toAdminProduct)}
      query={query}
      sort={sort}
      page={page}
      pages={pages}
      total={total}
    />
  )
}
