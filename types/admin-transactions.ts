export type TransactionChartPoint = {
  date: string
  revenue: number
  transactions: number
}

export type TransactionRow = {
  id: string
  orderNumber: string
  customerName: string
  customerEmail: string
  amount: number
  paymentMode: string
  paymentAction: string
  status: string
  createdAt: string
}

export type TransactionsPage = {
  rows: TransactionRow[]
  page: number
  pageSize: number
  total: number
  totalPages: number
}
