"use client"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { formatCurrency } from "@/lib/utils"
import type { OrderHistoryPage } from "@/types/order-history"
import PaymentActionCell from "./PaymentActionCell"

interface Props {
  history: OrderHistoryPage
  paystackPublicKey: string
}

const OrderHistoryTable = ({ history, paystackPublicKey }: Props) => {
  const pageHref = (page: number) =>
    page > 1 ? `/account/order-history?page=${page}` : "/account/order-history"

  return (
    <div className="w-full">
      <div className="overflow-x-auto rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Order</TableHead>
              <TableHead>Date placed</TableHead>
              <TableHead>Delivery method</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Order total</TableHead>
              <TableHead className="text-center">Payment</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {history.orders.length ? (
              history.orders.map((order) => (
                <TableRow key={order.id}>
                  <TableCell className="font-medium">
                    <Link className="text-green-800 hover:underline" href={`/account/order-history/${encodeURIComponent(order.orderNumber)}`}>
                      {order.orderNumber}
                    </Link>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {new Date(order.createdAt).toLocaleDateString("en-GB", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    })}
                  </TableCell>
                  <TableCell className="capitalize">{order.shippingAddress.deliveryMethod}</TableCell>
                  <TableCell><Badge variant={order.status === "cancelled" ? "destructive" : order.status === "delivered" ? "success" : "secondary"} className="capitalize">{order.status}</Badge></TableCell>
                  <TableCell className="text-right font-medium">
                    {formatCurrency(order.updatedOrderTotal, "GHS")}
                  </TableCell>
                  <TableCell><PaymentActionCell order={order} publicKey={paystackPublicKey} /></TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell
                  colSpan={6}
                  className="h-24 text-center"
                >
                  No orders available.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <div className="flex items-center justify-between gap-3 py-4">
        <span className="text-sm text-gray-500">
          {history.total ? `Showing ${(history.page - 1) * history.pageSize + 1}–${Math.min(history.page * history.pageSize, history.total)} of ${history.total}` : "No orders"}
        </span>
        <div className="flex items-center gap-2">
          <Button asChild={history.page > 1} disabled={history.page <= 1} variant="outline" size="sm">
            {history.page > 1 ? <Link href={pageHref(history.page - 1)}>Previous</Link> : <span>Previous</span>}
          </Button>
          <span className="text-sm text-gray-500">Page {history.page} of {history.totalPages}</span>
          <Button asChild={history.page < history.totalPages} disabled={history.page >= history.totalPages} variant="outline" size="sm">
            {history.page < history.totalPages ? <Link href={pageHref(history.page + 1)}>Next</Link> : <span>Next</span>}
          </Button>
        </div>
      </div>
    </div>
  )
}

export default OrderHistoryTable
