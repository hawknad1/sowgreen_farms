import { Button } from "@/components/ui/button"
import { useState } from "react"

const ExportProductList = () => {
  const [busy, setBusy] = useState(false)
  const handleExport = async () => {
    try {
      setBusy(true)
      const [response, { exportProducts }] = await Promise.all([
        fetch("/api/products?view=inventory", {cache:"no-store"}),
        import("@/lib/actions/exports/exportProductList"),
      ])
      if (!response.ok) {
        throw new Error("Failed to fetch products")
      }
      const products = await response.json()

      // Generate the Excel file
      const buffer = await exportProducts(products)

      // Convert the buffer to a Blob
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      })

      // Create a download link and trigger the download
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = "products.xlsx" // Name of the downloaded file
      a.click()

      // Clean up the URL object
      window.URL.revokeObjectURL(url)
    } catch (error) {
      console.error("Error exporting products:", error)
      alert("Failed to export products")
    } finally {
      setBusy(false)
    }
  }

  return <Button disabled={busy} onClick={handleExport}>{busy ? "Exporting…" : "Export"}</Button>
}

export default ExportProductList
