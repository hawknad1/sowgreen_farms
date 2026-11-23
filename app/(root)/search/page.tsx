import { logDatabaseFailure } from "@/lib/api/database-errors"
import { searchProducts } from "@/lib/product-search"
import { Search } from "lucide-react"
import Image from "next/image"
import Link from "next/link"

type SearchPageProps = {
  searchParams: Promise<{ q?: string }>
}

export const metadata = {
  title: "Search products | Sowgreen",
}

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const { q = "" } = await searchParams
  const query = q.trim().slice(0, 80)
  let products: Awaited<ReturnType<typeof searchProducts>> = []
  let unavailable = false

  if (query.length >= 2) {
    try {
      products = await searchProducts(query, 40)
    } catch (error) {
      logDatabaseFailure("Search results", error)
      unavailable = true
    }
  }

  return (
    <main className="container mx-auto min-h-[65vh] flex-1 px-4 py-10 sm:px-6">
      <div className="mx-auto max-w-6xl">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-gray-900 sm:text-3xl">
            {query ? `Search results for “${query}”` : "Search products"}
          </h1>
          {query.length >= 2 && !unavailable && (
            <p className="mt-2 text-sm text-gray-500">
              {products.length} {products.length === 1 ? "product" : "products"} found
            </p>
          )}
        </div>

        {query.length < 2 ? (
          <div className="rounded-xl border border-gray-200 bg-white p-10 text-center">
            <Search className="mx-auto h-9 w-9 text-gray-400" />
            <p className="mt-3 text-gray-600">
              Enter at least two characters in the search bar.
            </p>
          </div>
        ) : unavailable ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-8 text-center text-amber-900">
            Search is temporarily unavailable. Please try again shortly.
          </div>
        ) : products.length === 0 ? (
          <div className="rounded-xl border border-gray-200 bg-white p-10 text-center">
            <Search className="mx-auto h-9 w-9 text-gray-400" />
            <p className="mt-3 font-medium text-gray-900">No matching products</p>
            <p className="mt-1 text-sm text-gray-500">
              Try another product name or category.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {products.map((product) => (
              <Link
                key={product.id}
                href={product.slug ? `/products/${product.slug}` : "/products"}
                className="group flex items-center gap-4 rounded-xl border border-gray-200 bg-white p-4 transition hover:-translate-y-0.5 hover:border-green-300 hover:shadow-md sm:block"
              >
                <div className="relative h-24 w-24 flex-shrink-0 overflow-hidden rounded-lg bg-gray-100 sm:h-44 sm:w-full">
                  {product.imageUrl && (
                    <Image
                      src={product.imageUrl}
                      alt={product.title}
                      fill
                      sizes="(min-width: 1280px) 25vw, (min-width: 1024px) 33vw, (min-width: 640px) 50vw, 96px"
                      className="object-cover transition duration-300 group-hover:scale-105"
                    />
                  )}
                </div>
                <div className="min-w-0 sm:mt-3">
                  <h2 className="truncate font-semibold text-gray-900 group-hover:text-green-700">
                    {product.title}
                  </h2>
                  <p className="mt-1 truncate text-sm text-gray-500">
                    {product.categoryName}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </main>
  )
}
