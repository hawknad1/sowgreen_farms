import Link from "next/link"
import { Button } from "@/components/ui/button"

export default function NotFound() {
  return (
    <div className="space-y-3 p-6">
      <h1 className="text-xl font-semibold">Product not found</h1>
      <Button asChild variant="outline">
        <Link href="/admin/products">Back to inventory</Link>
      </Button>
    </div>
  )
}
