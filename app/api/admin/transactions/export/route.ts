import ExcelJS from "exceljs"
import { NextRequest, NextResponse } from "next/server"
import { requireRole } from "@/lib/api/authz"
import prisma from "@/lib/prismadb"
import { transactionAmount, transactionWhere } from "@/lib/admin/transactions"

export const runtime = "nodejs"
const MAX_EXPORT_ROWS = 5_000

function safeCell(value: string) {
  return /^[=+\-@]/.test(value) ? `'${value}` : value
}

export async function GET(req: NextRequest) {
  const roleResult = await requireRole(["admin", "supervisor"])
  if (!roleResult.ok) return roleResult.response

  const orders = await prisma.order.findMany({
    where: transactionWhere({
      query: req.nextUrl.searchParams.get("query") ?? undefined,
      paymentAction: req.nextUrl.searchParams.get("paymentAction") ?? undefined,
    }),
    orderBy: { createdAt: "desc" },
    take: MAX_EXPORT_ROWS + 1,
    select: {
      orderNumber: true, createdAt: true, updatedOrderTotal: true, total: true,
      deliveryFee: true, paymentMode: true, paymentAction: true, status: true,
      shippingAddress: { select: { name: true, email: true } },
    },
  })

  if (orders.length > MAX_EXPORT_ROWS) {
    return NextResponse.json({ error: "More than 5,000 rows match. Narrow the filters before exporting." }, { status: 413 })
  }

  const workbook = new ExcelJS.Workbook()
  workbook.creator = "Sowgreen Admin"
  workbook.created = new Date()
  const sheet = workbook.addWorksheet("Transactions", { views: [{ state: "frozen", ySplit: 1 }] })
  sheet.columns = [
    { header: "Order number", key: "orderNumber", width: 20 },
    { header: "Customer", key: "customer", width: 28 },
    { header: "Email", key: "email", width: 32 },
    { header: "Date", key: "date", width: 22 },
    { header: "Payment method", key: "paymentMode", width: 18 },
    { header: "Payment status", key: "paymentAction", width: 18 },
    { header: "Order status", key: "status", width: 18 },
    { header: "Amount (GHS)", key: "amount", width: 18 },
  ]
  sheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } }
  sheet.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF14532D" } }
  for (const order of orders) {
    sheet.addRow({
      orderNumber: safeCell(order.orderNumber),
      customer: safeCell(order.shippingAddress?.name ?? "Unknown customer"),
      email: safeCell(order.shippingAddress?.email ?? ""),
      date: order.createdAt,
      paymentMode: safeCell(order.paymentMode ?? "Not recorded"),
      paymentAction: safeCell(order.paymentAction ?? "pending"),
      status: safeCell(order.status ?? "processing"),
      amount: transactionAmount(order),
    })
  }
  sheet.getColumn("date").numFmt = "yyyy-mm-dd hh:mm"
  sheet.getColumn("amount").numFmt = '"GHS" #,##0.00'
  sheet.autoFilter = { from: "A1", to: "H1" }

  const buffer = await workbook.xlsx.writeBuffer()
  return new NextResponse(buffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="sowgreen-transactions-${new Date().toISOString().slice(0, 10)}.xlsx"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  })
}
