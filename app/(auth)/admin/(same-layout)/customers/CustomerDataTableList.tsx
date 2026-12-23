"use client"

import React from "react"
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
} from "@tanstack/react-table"
import { Button } from "@/components/ui/button"

import { Input } from "@/components/ui/input"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import ExportDialog from "@/components/admin/Export"
import { useRouter } from "next/navigation"
import Form from "next/form"
import { createCustomerColumns } from "@/app/(auth)/admin/(same-layout)/customers/customerColumns"
import type { CustomerRow } from "./page"

interface UserProps {
  users: CustomerRow[]
  q: string
  sort?: "asc" | "desc"
  page: number
  pages: number
  total: number
}

const CustomerDataTableList = ({ users, q, sort, page, pages, total }: UserProps) => {
  const router = useRouter()
  const [rows, setRows] = React.useState(users)
  const [rowSelection, setRowSelection] = React.useState<Record<string, boolean>>({})
  const navigate = React.useCallback((nextPage: number, nextSort = sort) => {
    const params = new URLSearchParams()
    if (q) params.set("q", q)
    if (nextSort) params.set("sort", nextSort)
    params.set("page", String(nextPage))
    router.push(`/admin/customers?${params}`, { scroll: false })
  }, [router, q, sort])

  React.useEffect(() => setRows(users), [users])

  const updateBalance = React.useCallback(
    (customerId: string, balance: number) => {
      setRows((current) =>
        current.map((customer) =>
          customer.id === customerId ? { ...customer, balance } : customer,
        ),
      )
    },
    [],
  )
  const columns = React.useMemo(
    () => createCustomerColumns(() => navigate(1, sort === "asc" ? "desc" : "asc"), updateBalance),
    [navigate, sort, updateBalance],
  )

  const table = useReactTable({
    data: rows,
    columns,
    getRowId: (row) => row.id,
    getCoreRowModel: getCoreRowModel(),
    onRowSelectionChange: setRowSelection,
    state: { rowSelection },
  })

  return (
    <div className="w-full p-4">
      <div className="flex items-center py-4 gap-x-5 top-0 sticky inset-0 z-10 bg-white">
        <div className="flex w-full justify-between items-center">
          <Form action="/admin/customers" className="flex items-center gap-2">
            {sort && <input type="hidden" name="sort" value={sort} />}
            <Input name="q" type="search" defaultValue={q} maxLength={254}
              placeholder="Name or email" aria-label="Search customers by name or email" />
            <Button type="submit" variant="outline">Search</Button>
          </Form>

          <ExportDialog />
        </div>
      </div>
      <div className="rounded-md border">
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
          {total} accounts · Page {page} of {pages}
        </div>
        <div className="space-x-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate(page - 1)}
            disabled={page <= 1}
          >
            Previous
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate(page + 1)}
            disabled={page >= pages}
          >
            Next
          </Button>
        </div>
      </div>
    </div>
  )
}

export default CustomerDataTableList
