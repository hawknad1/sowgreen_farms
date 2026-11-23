"use client"

import { Button } from "@/components/ui/button"

export default function OrderHistoryError({ reset }: { reset: () => void }) {
  return (
    <div className="container mx-auto flex min-h-[60vh] max-w-2xl flex-col items-center justify-center px-4 text-center">
      <h1 className="text-2xl font-semibold">We couldn’t load your orders</h1>
      <p className="mt-2 text-muted-foreground">Please check your connection and try again.</p>
      <Button className="mt-5" onClick={reset}>Try again</Button>
    </div>
  )
}
