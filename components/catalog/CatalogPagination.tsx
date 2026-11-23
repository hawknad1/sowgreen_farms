"use client"

import { Button } from "@/components/ui/button"
import { ChevronLeft, ChevronRight } from "lucide-react"
import Link from "next/link"
import { usePathname, useSearchParams } from "next/navigation"

interface CatalogPaginationProps {
  page: number
  totalPages: number
  total: number
  pageSize: number
}

export default function CatalogPagination({
  page,
  totalPages,
  total,
  pageSize,
}: CatalogPaginationProps) {
  const pathname = usePathname()
  const searchParams = useSearchParams()

  if (total === 0) return null

  const makeHref = (targetPage: number) => {
    const params = new URLSearchParams(searchParams.toString())
    if (targetPage <= 1) params.delete("page")
    else params.set("page", String(targetPage))
    return `${pathname}${params.size ? `?${params.toString()}` : ""}`
  }

  const firstItem = (page - 1) * pageSize + 1
  const lastItem = Math.min(page * pageSize, total)
  const visiblePages = Array.from(
    new Set([1, page - 1, page, page + 1, totalPages])
  ).filter((value) => value >= 1 && value <= totalPages)

  return (
    <nav
      className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-gray-100 pt-6 sm:flex-row"
      aria-label="Product pagination"
    >
      <p className="text-sm text-gray-600" aria-live="polite">
        Showing {firstItem}–{lastItem} of {total} products
      </p>

      <div className="flex items-center gap-1">
        <Button asChild variant="outline" size="sm" disabled={page === 1}>
          <Link
            href={makeHref(Math.max(1, page - 1))}
            aria-disabled={page === 1}
            tabIndex={page === 1 ? -1 : undefined}
            scroll
          >
            <ChevronLeft className="mr-1 h-4 w-4" />
            Previous
          </Link>
        </Button>

        <div className="hidden items-center gap-1 sm:flex">
          {visiblePages.map((pageNumber, index) => {
            const previous = visiblePages[index - 1]
            return (
              <span key={pageNumber} className="flex items-center gap-1">
                {previous && pageNumber - previous > 1 && (
                  <span className="px-1 text-gray-400">…</span>
                )}
                <Button
                  asChild
                  size="sm"
                  variant={pageNumber === page ? "default" : "outline"}
                  className="min-w-9"
                >
                  <Link
                    href={makeHref(pageNumber)}
                    aria-current={pageNumber === page ? "page" : undefined}
                  >
                    {pageNumber}
                  </Link>
                </Button>
              </span>
            )
          })}
        </div>

        <Button
          asChild
          variant="outline"
          size="sm"
          disabled={page === totalPages}
        >
          <Link
            href={makeHref(Math.min(totalPages, page + 1))}
            aria-disabled={page === totalPages}
            tabIndex={page === totalPages ? -1 : undefined}
            scroll
          >
            Next
            <ChevronRight className="ml-1 h-4 w-4" />
          </Link>
        </Button>
      </div>
    </nav>
  )
}
