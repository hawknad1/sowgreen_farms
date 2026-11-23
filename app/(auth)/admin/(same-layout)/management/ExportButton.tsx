"use client"

import { Button } from "@/components/ui/button"
import { useDateRangeStore } from "@/store"
import { ArrowDownTrayIcon } from "@heroicons/react/20/solid"
import { useState } from "react"
import toast from "react-hot-toast"

export default function ExportButton() {
  const { dateRange } = useDateRangeStore()
  const [isLoading, setIsLoading] = useState(false) // Loading state
  const hasDateRange = Boolean(dateRange[0] && dateRange[1])

  const handleExport = async () => {
    if (!dateRange[0] || !dateRange[1]) {
      toast.error("Select a start and end date")
      return
    }
    setIsLoading(true) // Set loading state to true
    try {
      const { default: downloadExcel } = await import("@/lib/downloadExcel")
      await downloadExcel(dateRange[0], dateRange[1]) // Ensure downloadExcel is a promise
      // window.location.reload() // Reload the page after download
    } catch (error) {
      console.error("Export failed:", error) // Handle errors if needed
      toast.error(
        error instanceof Error ? error.message : "Failed to export orders"
      )
    } finally {
      setIsLoading(false) // Reset loading state
    }
  }

  return (
    <Button
      onClick={handleExport}
      disabled={isLoading || !hasDateRange}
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
