export type AccountProfile = {
  name: string
  email: string
  phone: string
  image: string | null
  dateOfBirth: string
  address: string
  city: string
  region: string
  country: string
  whatsappOptIn: boolean
  balance: number
  createdAt: string
  recentOrders: Array<{
    id: string
    orderNumber: string
    status: string
    createdAt: string
    total: number
    deliveryFee: number
    itemCount: number
    paymentAction: string
    paymentMode: string
    cardType: string | null
    last4Digits: string | null
  }>
}
