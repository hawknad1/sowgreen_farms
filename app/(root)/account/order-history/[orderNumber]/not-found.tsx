import { Button } from "@/components/ui/button"
import Link from "next/link"

export default function OrderNotFound() {
  return (
    <main className="flex min-h-[60vh] items-center justify-center px-4">
      <div className="max-w-md text-center">
        <p className="text-sm font-semibold uppercase tracking-wide text-sowgren_Color">
          Order not found
        </p>
        <h1 className="mt-2 text-2xl font-bold text-gray-900">
          We could not find that order
        </h1>
        <p className="mt-3 text-sm text-gray-600">
          It may not exist, or it may belong to a different account.
        </p>
        <Button asChild className="mt-6">
          <Link href="/account/order-history">Return to order history</Link>
        </Button>
      </div>
    </main>
  )
}
