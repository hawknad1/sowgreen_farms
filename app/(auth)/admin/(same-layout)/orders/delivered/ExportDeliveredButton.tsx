"use client"

import { Button } from "@/components/ui/button"
import { useDateRangeStore } from "@/store"
import { ArrowDownTrayIcon } from "@heroicons/react/20/solid"
import { useState } from "react"
import toast from "react-hot-toast"

export default function ExportDeliveredButton() {
  const { dateRange } = useDateRangeStore()
  const [isLoading, setIsLoading] = useState(false) // Loading state

  const handleExport = async () => {
    const [from, to] = dateRange
    if (!from || !to) return
    setIsLoading(true) // Set loading state to true
    try {
      const { default: exportDeliveredSheet } = await import("@/lib/actions/exports/exportDelivered")
      await exportDeliveredSheet(from, to)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to export delivered orders")
    } finally {
      setIsLoading(false) // Reset loading state
    }
  }

  return (
    <Button
      onClick={handleExport}
      disabled={isLoading || !dateRange[0] || !dateRange[1]}
      className={`w-full max-w-60 flex gap-x-2 ${
        isLoading ? "opacity-50 cursor-not-allowed" : ""
      }`}
    >
      {isLoading ? (
        <span className="loading loading-spinner loading-sm"></span> // Add a loading spinner
      ) : (
        <>
          <ArrowDownTrayIcon className="h-4 w-4" />
          Export
        </>
      )}
    </Button>
  )
}
