export interface DashboardSummary {
  totalRevenue: number
  totalCustomers: number
  totalTransactions: number
  totalProducts: number
  paidTransactions: number
}

export interface AdminOrderRow {
  id: string
  orderNumber: string
  createdAt: string
  shippingAddress: { name: string }
  status: string | null
  total: number | null
  deliveryFee: number | null
  creditAppliedTotal?: number | null
  updatedOrderTotal: number | null
  paymentAction: string | null
}

export interface AdminOrdersPage {
  orders: AdminOrderRow[]
  page: number
  pageSize: number
  total: number
  totalPages: number
}
