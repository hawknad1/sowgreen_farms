"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { useCartStore } from "@/store"

const TAX_POLL_INTERVAL_MS = 15_000

export default function TaxRateRefresh({
  initialVersion,
  initialRate,
}: {
  initialVersion: string | null
  initialRate: number | null
}): null {
  const router = useRouter()
  const refreshCartPrices = useCartStore((state) => state.refreshCartPrices)
  const versionRef = React.useRef(initialVersion)
  const checkingRef = React.useRef(false)

  React.useEffect(() => {
    if (typeof initialRate === "number") refreshCartPrices(initialRate)
  }, [initialRate, refreshCartPrices])

  React.useEffect(() => {
    let active = true

    async function checkForTaxChange(): Promise<void> {
      if (!active || checkingRef.current || document.visibilityState === "hidden") return
      checkingRef.current = true
      try {
        const response = await fetch("/api/tax-rate", { cache: "no-store" })
        if (!response.ok) return
        const data = (await response.json()) as { version?: string; rate?: number }
        if (!data.version) return

        if (versionRef.current && versionRef.current !== data.version) {
          versionRef.current = data.version
          if (typeof data.rate === "number") refreshCartPrices(data.rate)
          router.refresh()
          window.dispatchEvent(new CustomEvent("sowgreen:tax-rate-changed"))
        } else if (!versionRef.current) {
          versionRef.current = data.version
        }
      } catch {
        // A temporary connectivity issue should not interrupt shopping.
      } finally {
        checkingRef.current = false
      }
    }

    const interval = window.setInterval(checkForTaxChange, TAX_POLL_INTERVAL_MS)
    const onFocus = (): void => void checkForTaxChange()
    const onVisibilityChange = (): void => {
      if (document.visibilityState === "visible") void checkForTaxChange()
    }
    window.addEventListener("focus", onFocus)
    document.addEventListener("visibilitychange", onVisibilityChange)

    return () => {
      active = false
      window.clearInterval(interval)
      window.removeEventListener("focus", onFocus)
      document.removeEventListener("visibilitychange", onVisibilityChange)
    }
  }, [refreshCartPrices, router])

  return null
}
