declare module "@paystack/inline-js" {
  export interface PaystackTransaction {
    reference: string
    status?: string
    [key: string]: unknown
  }

  export interface PaystackOptions {
    key: string
    email: string
    amount: number
    currency?: string
    reference?: string
    firstName?: string
    metadata?: Record<string, unknown>
    onSuccess?: (transaction: PaystackTransaction) => void
    onCancel?: () => void
    onError?: (error: unknown) => void
  }

  export default class Paystack {
    newTransaction(options: PaystackOptions): unknown
  }
}
