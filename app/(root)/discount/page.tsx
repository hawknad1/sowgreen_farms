import { getCatalogPage } from "@/lib/catalog"
import { getCategories } from "@/lib/utils"
import DiscountClient from "./DiscountClient"

interface DiscountSearchParams {
  sort?: string
  category?: string
  discount?: string
  page?: string
}

export default async function DiscountPage({
  searchParams,
}: {
  searchParams: Promise<DiscountSearchParams>
}) {
  const params = await searchParams
  const [catalog, categories] = await Promise.all([
    getCatalogPage({
      page: params.page,
      sort: params.sort,
      category: params.category,
      discounted: true,
      minDiscount: params.discount,
    }),
    getCategories(),
  ])

  return (
    <DiscountClient
      initialProducts={catalog.products}
      categories={categories}
      pagination={catalog}
    />
  )
}
