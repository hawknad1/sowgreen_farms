"use client"

import { Button } from "@/components/ui/button"

export default function ProductsError({ reset }: { reset: () => void }) {
  return (
    <div className="space-y-3 p-6" role="alert">
      <p>We couldn’t load this product page. Please try again.</p>
      <Button onClick={reset}>Retry</Button>
    </div>
  )
}
