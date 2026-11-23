import Link from "next/link"
import { Download } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { formatCurrency } from "@/lib/utils"
import type { TransactionsPage } from "@/types/admin-transactions"

type Props = { data: TransactionsPage; query: string; paymentAction: string }

function pageUrl(page: number, query: string, paymentAction: string) {
  const params = new URLSearchParams()
  if (page > 1) params.set("page", String(page))
  if (query) params.set("query", query)
  if (paymentAction && paymentAction !== "all") params.set("paymentAction", paymentAction)
  return params.size ? `/admin/transactions?${params}` : "/admin/transactions"
}

export default function TransactionTable({ data, query, paymentAction }: Props) {
  const exportParams = new URLSearchParams()
  if (query) exportParams.set("query", query)
  if (paymentAction && paymentAction !== "all") exportParams.set("paymentAction", paymentAction)
  const exportUrl = `/api/admin/transactions/export${exportParams.size ? `?${exportParams}` : ""}`

  return (
    <section className="rounded-xl border bg-white">
      <div className="flex flex-col gap-3 border-b p-4 lg:flex-row lg:items-end lg:justify-between">
        <div><h2 className="text-lg font-semibold">Transaction history</h2><p className="text-sm text-muted-foreground">{data.total.toLocaleString()} records</p></div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <form className="flex gap-2" action="/admin/transactions">
            <Input name="query" defaultValue={query} placeholder="Order or customer" className="w-full sm:w-56" />
            <select name="paymentAction" defaultValue={paymentAction || "all"} className="h-10 rounded-md border bg-background px-3 text-sm" aria-label="Payment status">
              <option value="all">All payments</option><option value="paid">Paid</option><option value="pending">Pending</option>
            </select>
            <Button type="submit" variant="outline">Filter</Button>
          </form>
          <Button asChild><a href={exportUrl} download><Download className="mr-2 h-4 w-4" /> Export Excel</a></Button>
        </div>
      </div>
      <div className="overflow-x-auto">
        <Table>
          <TableHeader><TableRow>
            <TableHead>Order</TableHead><TableHead>Customer</TableHead><TableHead>Date</TableHead><TableHead>Method</TableHead><TableHead>Payment</TableHead><TableHead>Order status</TableHead><TableHead className="text-right">Amount</TableHead>
          </TableRow></TableHeader>
          <TableBody>
            {data.rows.length ? data.rows.map((row) => (
              <TableRow key={row.id}>
                <TableCell className="font-medium">{row.orderNumber}</TableCell>
                <TableCell><div>{row.customerName}</div>{row.customerEmail ? <div className="text-xs text-muted-foreground">{row.customerEmail}</div> : null}</TableCell>
                <TableCell className="whitespace-nowrap">{new Date(row.createdAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}</TableCell>
                <TableCell className="capitalize">{row.paymentMode}</TableCell>
                <TableCell><Badge variant={row.paymentAction === "paid" ? "default" : "secondary"} className="capitalize">{row.paymentAction}</Badge></TableCell>
                <TableCell className="capitalize">{row.status}</TableCell>
                <TableCell className="text-right font-medium">{formatCurrency(row.amount, "GHS")}</TableCell>
              </TableRow>
            )) : <TableRow><TableCell colSpan={7} className="h-28 text-center">No transactions match these filters.</TableCell></TableRow>}
          </TableBody>
        </Table>
      </div>
      <div className="flex items-center justify-between border-t p-4 text-sm">
        <span className="text-muted-foreground">Page {data.page} of {data.totalPages}</span>
        <div className="flex gap-2">
          <Button asChild={data.page > 1} disabled={data.page <= 1} variant="outline" size="sm">{data.page > 1 ? <Link href={pageUrl(data.page - 1, query, paymentAction)}>Previous</Link> : <span>Previous</span>}</Button>
          <Button asChild={data.page < data.totalPages} disabled={data.page >= data.totalPages} variant="outline" size="sm">{data.page < data.totalPages ? <Link href={pageUrl(data.page + 1, query, paymentAction)}>Next</Link> : <span>Next</span>}</Button>
        </div>
      </div>
    </section>
  )
}
