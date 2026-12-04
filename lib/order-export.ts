export function calendarDay(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${date.getFullYear()}-${month}-${day}`
}

export function parseExportDay(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null
  const date = new Date(`${value}T00:00:00.000Z`)
  return Number.isFinite(+date) && date.toISOString().slice(0, 10) === value
    ? date
    : null
}

export function deliveryExportDay(value: string) {
  const cleaned = value.trim()
    .replace(/^(?:Mon(?:day)?|Tue(?:sday)?|Wed(?:nesday)?|Thu(?:rsday)?|Fri(?:day)?|Sat(?:urday)?|Sun(?:day)?),\s*/i, "")
    .replace(/(\d+)(st|nd|rd|th)\b/i, "$1")
  if (/^\d{4}-\d{2}-\d{2}$/.test(cleaned)) {
    return parseExportDay(cleaned) ? cleaned : null
  }
  const parts = /^[A-Za-z]+\s*,?\s+(\d{1,2}),?\s+\d{4}$/.exec(cleaned)
  if (!parts) return null
  const date = new Date(`${cleaned} UTC`)
  return date.getUTCDate() === Number(parts[1])
    ? date.toISOString().slice(0, 10)
    : null
}

type ExportLine = {
  price: number | null
  baseUnitPrice?: number | null
  quantity: number
  available?: boolean | null
}

// This predates both the commission pricing rollout and the first stored rate.
// Use a fixed boundary so edits to tax settings can't change historical reports.
const PRE_COMMISSION_END = Date.UTC(2025, 10, 7)

export function deliveredExportBasePrice(
  orderCreatedAt: Date,
  line: Pick<ExportLine, "baseUnitPrice" | "price"> & { id: string },
) {
  if (line.baseUnitPrice != null) return line.baseUnitPrice

  // The MongoDB ObjectId records when the line was created. An older order may
  // have had items added after commission pricing was introduced.
  if (!(orderCreatedAt.getTime() < PRE_COMMISSION_END) || !/^[a-f\d]{24}$/i.test(line.id)) {
    return null
  }
  const lineCreatedAt = Number.parseInt(line.id.slice(0, 8), 16) * 1_000
  return lineCreatedAt < PRE_COMMISSION_END ? line.price : null
}

export async function fetchOrderExport<T>(
  from: Date,
  to: Date,
  status: "confirmed" | "delivered",
) {
  const params = new URLSearchParams({
    from: calendarDay(from),
    to: calendarDay(to),
    status,
  })
  const response = await fetch(`/api/admin/orders/export?${params}`, { cache: "no-store" })
  const data = await response.json().catch((): null => null)
  if (!response.ok) {
    throw new Error(data?.error || "Failed to prepare the order export")
  }
  if (!data || !Array.isArray(data.products) || !Array.isArray(data.orders)) {
    throw new Error("The export server returned an invalid response")
  }
  return data as { products: { id: string; title: string }[]; orders: T[] }
}

export function deliveredOrderSplit(lines: ExportLine[], deliveryFee: number) {
  let commission = 0
  let proceeds = 0
  for (const line of lines) {
    if (line.available === false || line.quantity === 0) continue
    if (
      line.price == null || !Number.isFinite(line.price) || line.price < 0 ||
      line.baseUnitPrice == null || !Number.isFinite(line.baseUnitPrice) ||
      line.baseUnitPrice < 0
    ) {
      return ["Review pricing", "Review pricing"] as const
    }
    const base = Math.round(line.baseUnitPrice * 100)
    const gross = Math.round(line.price * 100)
    if (gross < base) return ["Review pricing", "Review pricing"] as const
    commission += (gross - base) * line.quantity
    proceeds += base * line.quantity
  }
  // Delivery belongs to Sowgreen. Commission is the merchandise markup only.
  return [commission / 100, (proceeds + Math.round(deliveryFee * 100)) / 100] as const
}
