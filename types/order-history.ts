export type OrderHistoryItem = {
  id: string
  orderNumber: string
  createdAt: string
  status: string
  total: number
  deliveryFee: number
  updatedOrderTotal: number
  remainingAmount: number
  paymentMode: string
  paymentAction: string
  shippingAddress: {
    name: string
    email: string
    phone: string
    deliveryMethod: string
  }
}

export type OrderHistoryPage = {
  orders: OrderHistoryItem[]
  page: number
  pageSize: number
  total: number
  totalPages: number
}
