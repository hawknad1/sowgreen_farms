import CatalogPagination from "@/components/catalog/CatalogPagination"
import ProductCard from "@/components/cards/product/ProductCard"
import { Button } from "@/components/ui/button"
import { getCatalogPage } from "@/lib/catalog"
import { ChevronLeft } from "lucide-react"
import Link from "next/link"
import { redirect } from "next/navigation"

interface CategorySearchParams {
  q?: string
  page?: string
  sort?: string
}

export default async function CategoryPage({
  searchParams,
}: {
  searchParams: Promise<CategorySearchParams>
}) {
  const params = await searchParams
  const categoryName = params.q?.trim().slice(0, 100)

  if (!categoryName) redirect("/products")

  const catalog = await getCatalogPage({
    category: categoryName,
    page: params.page,
    sort: params.sort,
  })

  return (
    <main className="container mx-auto min-h-[70vh] flex-1 px-4 py-8">
      <Button asChild variant="ghost" className="mb-6">
        <Link href="/products">
          <ChevronLeft className="mr-1 h-4 w-4" />
          All products
        </Link>
      </Button>

      <header className="mb-8">
        <p className="text-sm font-semibold uppercase tracking-wide text-green-700">
          Shop by category
        </p>
        <h1 className="mt-1 text-3xl font-bold text-gray-900">
          {categoryName}
        </h1>
        <p className="mt-2 text-gray-500">
          {catalog.total} {catalog.total === 1 ? "product" : "products"} available
        </p>
      </header>

      {catalog.products.length ? (
        <>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {catalog.products.map((product) => (
              <ProductCard key={product.id} data={product} />
            ))}
          </div>
          <CatalogPagination {...catalog} />
        </>
      ) : (
        <div className="rounded-xl border border-dashed border-gray-200 px-6 py-20 text-center">
          <h2 className="text-2xl font-semibold text-gray-800">
            No products found in {categoryName}
          </h2>
          <p className="mt-2 text-gray-500">
            Browse the full catalogue to discover other organic groceries.
          </p>
          <Button asChild variant="outline" className="mt-6">
            <Link href="/products">Browse all products</Link>
          </Button>
        </div>
      )}
    </main>
  )
}
