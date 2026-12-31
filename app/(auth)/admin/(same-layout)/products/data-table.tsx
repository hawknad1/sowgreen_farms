"use client"

import * as React from "react"
import {
  VisibilityState,
  flexRender,
  getCoreRowModel,
  useReactTable,
} from "@tanstack/react-table"
import { ChevronDown } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { columns } from "./columns"
import type { AdminProduct } from "@/types/admin-product"
import { useRouter } from "next/navigation"
import { Dialog, DialogTrigger } from "@/components/ui/dialog"
import { SquaresPlusIcon } from "@heroicons/react/20/solid"
import ExportProductList from "./ExportProductList"

const AddProductModal = React.lazy(() => import("./AddProductModal"))

interface ProductProps {
  products: (AdminProduct & { id: string })[]
  page: number
  pages: number
  total: number
  query: string
  sort: "asc" | "desc"
}

const ProductDataTable = ({ products, page, pages, total, query, sort }: ProductProps) => {
  const router = useRouter()
  const [pending, startTransition] = React.useTransition()
  const [open, setOpen] = React.useState(false)
  const [filter, setFilter] = React.useState(query)
  const sorting = [{ id: "title", desc: sort === "desc" }]

  const navigate = React.useCallback((nextPage: number, q: string, direction: string) => {
    const params = new URLSearchParams({page: String(nextPage), q, sort: direction})
    startTransition(() => router.replace("/admin/products?" + params, { scroll: false }))
  }, [router])

  React.useEffect(() => {
    if (filter.trim() === query) return
    const timer = setTimeout(() => navigate(1, filter.trim(), sort), 300)
    return () => clearTimeout(timer)
  }, [filter, query, sort, navigate])

  const [columnVisibility, setColumnVisibility] =
    React.useState<VisibilityState>({})
  const [rowSelection, setRowSelection] = React.useState<
    Record<string, boolean>
  >({})

  const table = useReactTable({
    data: products,
    columns,
    getRowId: (product) => product.id,
    manualPagination: true,
    manualFiltering: true,
    manualSorting: true,
    onSortingChange: () => navigate(1, filter.trim(), sort === "asc" ? "desc" : "asc"),
    getCoreRowModel: getCoreRowModel(),
    onColumnVisibilityChange: setColumnVisibility,
    onRowSelectionChange: setRowSelection,
    state: {
      sorting,
      columnVisibility,
      rowSelection,
    },
  })

  return (
    <div className="w-full p-4">
      <div className="flex items-center py-4 gap-x-5 top-0 sticky inset-0 z-10 bg-white shadow-sm">
        <Input
          placeholder="Filter products..."
          value={filter}
          maxLength={120}
          onChange={(event) => setFilter(event.target.value)}
          className="max-w-sm"
          aria-label="Filter products"
        />
        <DropdownMenu>
          <DropdownMenuTrigger asChild className="hidden lg:inline-flex">
            <Button variant="outline" className="ml-auto">
              Columns <ChevronDown className="ml-2 h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {table
              .getAllColumns()
              .filter((column) => column.getCanHide())
              .map((column) => (
                <DropdownMenuCheckboxItem
                  key={column.id}
                  className="capitalize"
                  checked={column.getIsVisible()}
                  onCheckedChange={(value) => column.toggleVisibility(!!value)}
                >
                  {column.id}
                </DropdownMenuCheckboxItem>
              ))}
          </DropdownMenuContent>
        </DropdownMenu>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button variant="secondary" className="flex gap-x-2 text-xs md:text-base">
              <SquaresPlusIcon className="h-4 w-4" />
              Add Product
            </Button>
          </DialogTrigger>
          {open && (
            <React.Suspense fallback={<span role="status">Opening form…</span>}>
              <AddProductModal onSaved={() => { setOpen(false); router.refresh() }} />
            </React.Suspense>
          )}
        </Dialog>

        <ExportProductList />
      </div>
      <div aria-busy={pending} className="rounded-md border aria-busy:opacity-60">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <TableHead key={header.id}>
                    {header.isPlaceholder
                      ? null
                      : flexRender(
                          header.column.columnDef.header,
                          header.getContext()
                        )}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow
                  key={row.id}
                  data-state={row.getIsSelected() ? "selected" : undefined}
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id}>
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext()
                      )}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell
                  colSpan={columns.length}
                  className="h-24 text-center"
                >
                  No results.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      <div className="flex items-center justify-end space-x-2 py-4">
        <div className="flex-1 text-sm text-muted-foreground">
          {total} products · Page {page} of {pages} · {Object.keys(rowSelection).length} selected
        </div>
        <div className="space-x-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate(page - 1, query, sort)}
            disabled={pending || filter.trim() !== query || page <= 1}
          >
            Previous
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate(page + 1, query, sort)}
            disabled={pending || filter.trim() !== query || page >= pages}
          >
            Next
          </Button>
        </div>
      </div>
    </div>
  )
}

export default ProductDataTable
