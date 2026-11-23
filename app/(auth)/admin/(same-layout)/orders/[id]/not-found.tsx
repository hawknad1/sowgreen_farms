import { Button } from "@/components/ui/button"
import Link from "next/link"

export default function AdminOrderNotFound() {
  return (
    <main className="flex min-h-[60vh] items-center justify-center p-6">
      <div className="max-w-md text-center">
        <h1 className="text-2xl font-bold text-gray-900">Order not found</h1>
        <p className="mt-3 text-sm text-gray-600">
          This order may have been removed, or the link is no longer valid.
        </p>
        <Button asChild className="mt-6">
          <Link href="/admin/orders">Return to orders</Link>
        </Button>
      </div>
    </main>
  )
}
