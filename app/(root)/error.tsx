"use client"

import { Button } from "@/components/ui/button"
import Link from "next/link"
import { useEffect } from "react"

export default function RootError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error("Storefront page failed", error)
  }, [error])

  return (
    <main className="container mx-auto flex min-h-[60vh] items-center justify-center px-4 py-16">
      <div className="max-w-md text-center">
        <p className="text-sm font-semibold uppercase tracking-wide text-green-700">
          Temporary problem
        </p>
        <h1 className="mt-2 text-3xl font-bold text-gray-900">
          We couldn&apos;t load this page
        </h1>
        <p className="mt-3 text-gray-600">
          Please try again. If the problem continues, return to the full product
          catalogue.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Button onClick={reset}>Try again</Button>
          <Button asChild variant="outline">
            <Link href="/products">View products</Link>
          </Button>
        </div>
      </div>
    </main>
  )
}
