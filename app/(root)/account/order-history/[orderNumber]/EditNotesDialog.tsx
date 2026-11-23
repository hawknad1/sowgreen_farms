"use client"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import type { CustomerOrderDetail } from "@/types/customer-order-detail"
import { SquarePen } from "lucide-react"
import { useRouter } from "next/navigation"
import { useState } from "react"
import toast from "react-hot-toast"

export default function EditNotesDialog({
  order,
}: {
  order: CustomerOrderDetail
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [notes, setNotes] = useState(order.specialNotes)
  const canEdit = order.status === "processing" && order.paymentAction !== "paid"

  const save = async () => {
    setSaving(true)
    try {
      const response = await fetch(`/api/orders/${order.id}/notes`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ specialNotes: notes }),
      })
      const result = (await response
        .json()
        .catch((): null => null)) as { message?: string } | null
      if (!response.ok) {
        throw new Error(result?.message || "Unable to update order notes")
      }
      toast.success("Order notes updated")
      setOpen(false)
      router.refresh()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to update notes")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <div className="mt-4 flex items-start justify-between border-t border-gray-100 pt-4">
        <div className="min-w-0 pr-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
            Order notes
          </p>
          <p className="mt-1 whitespace-pre-wrap text-sm text-gray-700">
            {order.specialNotes || "No notes added"}
          </p>
        </div>
        <DialogTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            disabled={!canEdit}
            aria-label={order.specialNotes ? "Edit order notes" : "Add order notes"}
          >
            <SquarePen className="h-4 w-4" />
          </Button>
        </DialogTrigger>
      </div>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{order.specialNotes ? "Edit" : "Add"} order notes</DialogTitle>
          <DialogDescription>
            Add delivery instructions or other information for this order.
          </DialogDescription>
        </DialogHeader>
        <Textarea
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          maxLength={1000}
          rows={5}
          placeholder="Add order notes"
          aria-label="Order notes"
        />
        <p className="text-right text-xs text-gray-500">{notes.length}/1000</p>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={save} disabled={saving || notes === order.specialNotes}>
            {saving ? "Saving…" : "Save notes"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
