import ProductsClient from "./ProductsClient"
import { getCatalogPage } from "@/lib/catalog"
import { getCategories } from "@/lib/utils"

interface ProductsSearchParams {
  sort?: string
  category?: string
  collection?: string
  discount?: string
  page?: string
}

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<ProductsSearchParams>
}) {
  const params = await searchParams
  const [catalog, categories] = await Promise.all([
    getCatalogPage({
      page: params.page,
      sort: params.sort,
      category: params.category,
      collection: params.collection,
      minDiscount: params.discount,
    }),
    getCategories(),
  ])

  return (
    <ProductsClient
      initialProducts={catalog.products}
      categories={categories}
      pagination={catalog}
    />
  )
}
