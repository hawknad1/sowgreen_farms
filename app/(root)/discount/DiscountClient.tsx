"use client"

import CatalogPagination from "@/components/catalog/CatalogPagination"
import ProductCard from "@/components/cards/product/ProductCard"
import ProductsSkeleton from "@/components/skeletons/ProductsSkeleton"
import PaginationButtons from "@/components/sort/PaginationButtons"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import type { CatalogPage } from "@/lib/catalog"
import type { Category, Product } from "@/types"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useTransition } from "react"
import ProductsHeroBanner from "./ProductsHeroBanner"

interface DiscountClientProps {
  initialProducts: Product[]
  categories: Category[]
  pagination: Pick<
    CatalogPage,
    "page" | "pageSize" | "total" | "totalPages" | "sort"
  >
}

export default function DiscountClient({
  initialProducts,
  categories,
  pagination,
}: DiscountClientProps) {
  const searchParams = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()
  const [isPending, startTransition] = useTransition()
  const sortOption = searchParams.get("sort") || pagination.sort

  const updateSort = (value: string) => {
    const params = new URLSearchParams(searchParams.toString())
    params.set("sort", value)
    params.delete("page")
    startTransition(() => router.push(`${pathname}?${params.toString()}`))
  }

  return (
    <main className="container mx-auto px-4 py-8 sm:px-10">
      <ProductsHeroBanner />

      <div className="mb-8 flex flex-col items-start justify-between gap-4 md:flex-row md:items-center">
        <div className="w-full">
          <PaginationButtons categories={categories} />
        </div>
        <div className="w-full md:w-auto">
          <Select onValueChange={updateSort} value={sortOption}>
            <SelectTrigger className="w-full bg-background md:w-48">
              <SelectValue placeholder="Sort discounted products" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="alphabetical">Alphabetical</SelectItem>
                <SelectItem value="popularity">Popularity</SelectItem>
                <SelectItem value="price-low">Price: Low to High</SelectItem>
                <SelectItem value="price-high">Price: High to Low</SelectItem>
                <SelectItem value="newest">Newest Arrivals</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>
      </div>

      {isPending ? (
        <ProductsSkeleton />
      ) : initialProducts.length === 0 ? (
        <div className="rounded-xl border border-dashed border-gray-200 py-16 text-center">
          <h2 className="text-2xl font-semibold text-gray-700">
            No discounted products found
          </h2>
          <p className="mt-2 text-gray-500">
            Try a lower discount threshold or another category.
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {initialProducts.map((product) => (
              <ProductCard key={product.id} data={product} />
            ))}
          </div>
          <CatalogPagination {...pagination} />
        </>
      )}
    </main>
  )
}
