"use client"

import ExportDialog from "@/components/admin/Export"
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
import type { AdminOrderRow, AdminOrdersPage } from "@/types/admin-dashboard"
import type { Order } from "@/types"
import {
  ColumnFiltersState,
  SortingState,
  VisibilityState,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  useReactTable,
} from "@tanstack/react-table"
import { ChevronDown } from "lucide-react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import * as React from "react"
import { columns } from "./columns"
import DataSkeletons from "@/components/skeletons/DataSkeletons"

interface OrdersProps {
  order: AdminOrderRow[] | Order[]
  loading?: boolean
  pagination?: Pick<
    AdminOrdersPage,
    "page" | "pageSize" | "total" | "totalPages"
  >
  query?: string
  status?: string
  sort?: string
  direction?: "asc" | "desc"
}

export default function OrdersDataTable({
  order,
  loading = false,
  pagination,
  query = "",
  status = "",
  sort = "createdAt",
  direction = "desc",
}: OrdersProps) {
  const serverPaginated = Boolean(pagination)
  const pageInfo = pagination ?? {
    page: 1,
    pageSize: 10,
    total: order.length,
    totalPages: Math.max(1, Math.ceil(order.length / 10)),
  }
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [searchValue, setSearchValue] = React.useState(query)
  const [statusValue, setStatusValue] = React.useState(status)
  const [sorting, setSorting] = React.useState<SortingState>([
    { id: sort, desc: direction === "desc" },
  ])
  const [columnVisibility, setColumnVisibility] =
    React.useState<VisibilityState>({})
  const [columnFilters, setColumnFilters] =
    React.useState<ColumnFiltersState>([])
  const [rowSelection, setRowSelection] = React.useState<
    Record<string, boolean>
  >({})

  const replaceParams = React.useCallback(
    (changes: Record<string, string | null>) => {
      const params = new URLSearchParams(searchParams.toString())
      Object.entries(changes).forEach(([key, value]) => {
        if (value) params.set(key, value)
        else params.delete(key)
      })
      router.replace(`${pathname}?${params.toString()}`, { scroll: false })
    },
    [pathname, router, searchParams]
  )

  React.useEffect(() => setSearchValue(query), [query])
  React.useEffect(() => setStatusValue(status), [status])

  React.useEffect(() => {
    if (!serverPaginated) return
    if (searchValue === query && statusValue === status) return
    const timeout = window.setTimeout(() => {
      replaceParams({
        query: searchValue.trim() || null,
        status: statusValue.trim() || null,
        page: null,
      })
    }, 350)
    return () => window.clearTimeout(timeout)
  }, [query, replaceParams, searchValue, serverPaginated, status, statusValue])

  const table = useReactTable<AdminOrderRow | Order>({
    data: order,
    columns: columns as never,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    manualPagination: serverPaginated,
    manualSorting: serverPaginated,
    manualFiltering: serverPaginated,
    pageCount: serverPaginated ? pageInfo.totalPages : undefined,
    onSortingChange: (updater) => {
      const next = typeof updater === "function" ? updater(sorting) : updater
      setSorting(next)
      const selected = next[0]
      if (serverPaginated) {
        replaceParams({
          sort: selected?.id ?? "createdAt",
          direction: selected?.desc ? "desc" : "asc",
          page: null,
        })
      }
    },
    onColumnVisibilityChange: setColumnVisibility,
    onColumnFiltersChange: setColumnFilters,
    onRowSelectionChange: setRowSelection,
    state: { sorting, columnFilters, columnVisibility, rowSelection },
    getRowId: (row) => row.id,
  })

  const goToPage = (page: number) => {
    replaceParams({ page: page > 1 ? String(page) : null })
  }

  const firstItem = pageInfo.total
    ? (pageInfo.page - 1) * pageInfo.pageSize + 1
    : 0
  const lastItem = Math.min(
    pageInfo.page * pageInfo.pageSize,
    pageInfo.total
  )

  return (
    <section className="w-full py-6" aria-labelledby="recent-orders-title">
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h2 id="recent-orders-title" className="text-lg font-semibold">
            Recent orders
          </h2>
          <p className="text-sm text-muted-foreground">
            Showing {firstItem}–{lastItem} of {pageInfo.total}
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <Input
            placeholder="Order number or customer…"
            value={searchValue}
            onChange={(event) => {
              setSearchValue(event.target.value)
              if (!serverPaginated) {
                table
                  .getColumn("orderNumber")
                  ?.setFilterValue(event.target.value)
              }
            }}
            className="w-full sm:w-64"
            aria-label="Search orders"
          />
          <Input
            placeholder="Status…"
            value={statusValue}
            onChange={(event) => {
              setStatusValue(event.target.value)
              if (!serverPaginated) {
                table.getColumn("status")?.setFilterValue(event.target.value)
              }
            }}
            className="w-full sm:w-40"
            aria-label="Filter by status"
          />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline">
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
                    onCheckedChange={(value) =>
                      column.toggleVisibility(Boolean(value))
                    }
                  >
                    {column.id}
                  </DropdownMenuCheckboxItem>
                ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <ExportDialog />
        </div>
      </div>

      <div className="overflow-x-auto rounded-md border">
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
            {loading ? (
              <TableRow>
                <TableCell colSpan={columns.length} className="h-14">
                  <DataSkeletons />
                </TableCell>
              </TableRow>
            ) : table.getRowModel().rows.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow
                  key={row.id}
                  data-state={row.getIsSelected() ? "selected" : undefined}
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id}>
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={columns.length} className="h-24 text-center">
                  No matching orders.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <div className="flex flex-col items-center justify-between gap-3 py-4 sm:flex-row">
        <div className="text-sm text-muted-foreground">
          {table.getSelectedRowModel().rows.length} row(s) selected on this page.
        </div>
        <div className="flex items-center gap-2">
          {serverPaginated ? (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={() => goToPage(pageInfo.page - 1)}
                disabled={pageInfo.page <= 1}
              >
                Previous
              </Button>
              <span className="text-sm text-muted-foreground">
                Page {pageInfo.page} of {pageInfo.totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => goToPage(pageInfo.page + 1)}
                disabled={pageInfo.page >= pageInfo.totalPages}
              >
                Next
              </Button>
            </>
          ) : (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={() => table.previousPage()}
                disabled={!table.getCanPreviousPage()}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => table.nextPage()}
                disabled={!table.getCanNextPage()}
              >
                Next
              </Button>
            </>
          )}
        </div>
      </div>
    </section>
  )
}
