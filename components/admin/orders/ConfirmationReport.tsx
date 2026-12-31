"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"

type Receipt = { id: string; attempts: number; retryable: boolean; recipient: string; kind: string; status: string; createdAt: string }

export default function ConfirmationReport({ orderId }: { orderId: string }) {
  const [rows, setRows] = useState<Receipt[]>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)

  async function refresh(retry?: Receipt) {
    setBusy(true)
    setError(false)
    try {
      const url = "/api/admin/orders/" + orderId + "/notifications"
      if (retry) {
        const res = await fetch(url, {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: retry.id, attempts: retry.attempts }),
        })
        if (!res.ok) throw new Error()
      }
      const result = await fetch(url, { cache: "no-store" })
      if (!result.ok) throw new Error()
      setRows(await result.json())
    } catch {
      setError(true)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="my-3 space-y-2 text-sm" aria-live="polite">
      <Button variant="outline" disabled={busy} type="button" onClick={() => refresh()}>
        {busy ? "Checking…" : "Check WhatsApp delivery"}
      </Button>
      {error && <p>Could not refresh message status.</p>}
      {rows?.length === 0 && <p>No confirmation messages recorded yet.</p>}
      {rows?.map((row) => (
        <p key={row.id}>
          {row.retryable && (
            <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => refresh(row)}>
              {row.status === "Pending" ? "Resume" : "Retry"}
            </Button>
          )}{" "}
          {row.recipient} · {row.kind} · {new Date(row.createdAt).toLocaleString()} · <strong>{row.status}</strong>
          {["Unknown", "Sending"].includes(row.status) && " · Check Twilio before resending."}
        </p>
      ))}
    </div>
  )
}
