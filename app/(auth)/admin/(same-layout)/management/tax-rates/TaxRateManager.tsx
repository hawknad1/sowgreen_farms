"use client"

import * as React from "react"
import { Pencil, Plus, ReceiptText, Trash2 } from "lucide-react"
import { useRouter } from "next/navigation"
import toast from "react-hot-toast"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader,
  AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader,
  DialogTitle, DialogTrigger,
} from "@/components/ui/dialog"

export type AdminTaxRate = {
  id: string
  rate: number
  country: string | null
  region: string | null
  isActive: boolean
  createdBy: string | null
  updatedBy: string | null
  createdAt: string
  updatedAt: string
}

function TaxRateForm({ taxRate }: { taxRate?: AdminTaxRate }) {
  const router = useRouter()
  const [open, setOpen] = React.useState(false)
  const [rate, setRate] = React.useState(String((taxRate?.rate ?? 0) * 100))
  const [isActive, setIsActive] = React.useState(taxRate?.isActive ?? false)
  const [saving, setSaving] = React.useState(false)

  async function save(event: React.FormEvent) {
    event.preventDefault()
    const percentage = Number(rate)
    if (!Number.isFinite(percentage) || percentage < 0 || percentage > 100) {
      toast.error("Enter a tax rate between 0% and 100%")
      return
    }

    setSaving(true)
    try {
      const response = await fetch(
        taxRate ? `/api/zoro/service-charge/${taxRate.id}` : "/api/zoro/service-charge",
        {
          method: taxRate ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ rate: percentage / 100, isActive }),
        }
      )
      const result = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(result.error || "Couldn't save tax rate")
      toast.success(taxRate ? "Tax rate updated" : "Tax rate created")
      setOpen(false)
      router.refresh()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't save tax rate")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {taxRate ? (
          <Button variant="outline" size="sm"><Pencil className="mr-2 h-4 w-4" />Edit</Button>
        ) : (
          <Button><Plus className="mr-2 h-4 w-4" />Add tax rate</Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={save} className="space-y-5">
          <DialogHeader>
            <DialogTitle>{taxRate ? "Edit tax rate" : "Add tax rate"}</DialogTitle>
            <DialogDescription>Rates are entered as percentages and applied to storefront prices.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor={`tax-rate-${taxRate?.id ?? "new"}`}>Tax rate (%)</Label>
            <Input
              id={`tax-rate-${taxRate?.id ?? "new"}`}
              type="number"
              inputMode="decimal"
              min="0"
              max="100"
              step="0.01"
              value={rate}
              onChange={(event) => setRate(event.target.value)}
              required
            />
          </div>
          <label className="flex cursor-pointer items-start gap-3 rounded-lg border p-3">
            <input type="checkbox" checked={isActive} onChange={(event) => setIsActive(event.target.checked)} className="mt-1 h-4 w-4" />
            <span><span className="block text-sm font-medium">Set as active rate</span><span className="block text-xs text-muted-foreground">Activating this rate automatically deactivates the current rate.</span></span>
          </label>
          <DialogFooter><Button type="submit" disabled={saving}>{saving ? "Saving…" : "Save tax rate"}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function DeleteTaxRate({ taxRate }: { taxRate: AdminTaxRate }) {
  const router = useRouter()
  const [deleting, setDeleting] = React.useState(false)

  async function remove() {
    setDeleting(true)
    try {
      const response = await fetch(`/api/zoro/service-charge/${taxRate.id}`, { method: "DELETE" })
      const result = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(result.error || "Couldn't delete tax rate")
      toast.success("Tax rate deleted")
      router.refresh()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't delete tax rate")
    } finally {
      setDeleting(false)
    }
  }

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild><Button variant="ghost" size="sm" className="text-destructive hover:text-destructive"><Trash2 className="mr-2 h-4 w-4" />Delete</Button></AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader><AlertDialogTitle>Delete this tax rate?</AlertDialogTitle><AlertDialogDescription>{taxRate.isActive ? "This is the active rate. Deleting it will immediately make the effective tax rate 0%." : "This tax rate will be permanently removed."}</AlertDialogDescription></AlertDialogHeader>
        <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={remove} disabled={deleting} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">{deleting ? "Deleting…" : "Delete tax rate"}</AlertDialogAction></AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

export default function TaxRateManager({ taxRates }: { taxRates: AdminTaxRate[] }) {
  const activeRate = taxRates.find((taxRate) => taxRate.isActive)

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div><h1 className="text-2xl font-bold tracking-tight">Tax & Pricing</h1><p className="text-sm text-muted-foreground">Control the tax rate applied to storefront product prices.</p></div>
        <TaxRateForm />
      </div>

      <section className="flex items-center gap-4 rounded-xl border border-green-200 bg-green-50 p-5">
        <div className="rounded-full bg-green-100 p-3 text-green-800"><ReceiptText className="h-6 w-6" /></div>
        <div><p className="text-sm font-medium text-green-800">Current effective rate</p><p className="text-3xl font-bold text-green-950">{((activeRate?.rate ?? 0) * 100).toFixed(2)}%</p><p className="text-xs text-green-800">Storefront caches are invalidated whenever this changes.</p></div>
      </section>

      <section className="overflow-hidden rounded-xl border bg-white">
        <div className="border-b p-4"><h2 className="font-semibold">Tax rate history</h2><p className="text-sm text-muted-foreground">Only one rate can be active at a time.</p></div>
        {taxRates.length ? (
          <div className="divide-y">
            {taxRates.map((taxRate) => (
              <div key={taxRate.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                  <div className={`h-3 w-3 rounded-full ${taxRate.isActive ? "bg-green-600" : "bg-gray-300"}`} />
                  <div><div className="flex items-center gap-2"><span className="text-lg font-semibold">{(taxRate.rate * 100).toFixed(2)}%</span>{taxRate.isActive ? <Badge>Active</Badge> : null}</div><p className="text-xs text-muted-foreground">Updated {new Date(taxRate.updatedAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}{taxRate.updatedBy ? ` by ${taxRate.updatedBy}` : ""}</p></div>
                </div>
                <div className="flex gap-1"><TaxRateForm taxRate={taxRate} /><DeleteTaxRate taxRate={taxRate} /></div>
              </div>
            ))}
          </div>
        ) : <div className="p-10 text-center text-muted-foreground">No tax rates configured. Storefront prices currently use a 0% rate.</div>}
      </section>
    </div>
  )
}
