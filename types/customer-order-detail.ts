export type CustomerOrderImage = {
  url: string
  publicId?: string
}

export type CustomerOrderDetail = {
  id: string
  orderNumber: string
  referenceNumber: string
  createdAt: string
  status: string
  total: number
  deliveryFee: number
  creditAppliedTotal: number
  balanceDeducted: number
  updatedOrderTotal: number
  paymentMode: string
  paymentAction: string
  specialNotes: string
  deliveryDate: string
  shippingAddress: {
    name: string
    region: string
    city: string
    address: string
    phone: string
    email: string
    deliveryMethod: string
  }
  products: Array<{
    id: string
    productId: string
    variantId: string | null
    price: number
    weight: number | null
    unit: string | null
    quantity: number
    quantityTotal: string | null
    available: boolean
    product: {
      title: string
      slug: string | null
      imageUrl: string
      images: CustomerOrderImage[]
      stock: number
      variants: Array<{
        id: string
        price: number
        weight: number | null
        unit: string | null
      }>
    }
  }>
}
