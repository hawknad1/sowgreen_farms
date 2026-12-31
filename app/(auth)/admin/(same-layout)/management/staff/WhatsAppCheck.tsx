import { useState } from "react"
import { Button } from "@/components/ui/button"
import type { Staff } from "@/types"

type Report = {
  warnings: string[]
  rows: { id: string; synced: boolean; greeting: string | null }[]
  unmatched: string[]
}

export default function WhatsAppCheck({ staff }: { staff: Staff[] }) {
  const [report, setReport] = useState<Report>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")

  async function check(id?: string) {
    setBusy(true)
    setError("")
    setReport(undefined)
    try {
      if (id) {
        const sync = await fetch("/api/management/staff/" + id, { method: "PATCH" })
        if (!sync.ok) throw new Error((await sync.json()).error || "Sync failed")
      }
      const response = await fetch("/api/management/staff?whatsapp=check", { cache: "no-store" })
      if (!response.ok) throw new Error("WhatsApp status unavailable")
      setReport(await response.json())
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not check WhatsApp")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="px-4 text-sm">
      <Button variant="outline" disabled={busy} onClick={() => check()}>
        {busy ? "Checking…" : "Check WhatsApp"}
      </Button>
      {error && <p role="alert" className="text-red-700">{error}</p>}
      {report && (
        <div className="mt-3 space-y-2" aria-live="polite">
          {report.warnings.map(warning => <p key={warning} className="text-amber-800">{warning}</p>)}
          {report.rows.map(row => (
            <div key={row.id} className="flex flex-wrap items-center gap-3">
              <strong>{staff.find(person => person.id === row.id)?.fullName ?? "Refresh staff list"}</strong>
              <span>Greeting · {row.greeting || "No record"}</span>
              {row.synced ? "In conversation" : (
                <Button size="sm" disabled={busy} onClick={() => check(row.id)}>Sync membership</Button>
              )}
            </div>
          ))}
          {!!report.unmatched.length && (
            <p>Review unmatched Twilio numbers ending in {report.unmatched.join(", ")} before removing them from the conversation.</p>
          )}
        </div>
      )}
    </div>
  )
}
