"use client"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { formatCurrency } from "@/lib/utils"
import type { UserDetailType } from "@/types"
import { Loader2 } from "lucide-react"
import { useMemo, useRef, useState } from "react"
import { toast } from "react-hot-toast"

type BalanceAction = "credit" | "debit"

interface Props {
  customer: UserDetailType
  onUpdated: (balance: number) => void
}

type AdjustmentResponse = {
  user?: { balance?: number }
  error?: string
}

export default function UpdateBalanceForm({ customer, onUpdated }: Props) {
  const [action, setAction] = useState<BalanceAction>("credit")
  const [amount, setAmount] = useState("")
  const [reason, setReason] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const submissionInFlight = useRef(false)
  const pendingRequestId = useRef<string | null>(null)
  const currentBalance = customer.balance ?? 0
  const parsedAmount = Number(amount)
  const validAmount =
    Number.isFinite(parsedAmount) &&
    parsedAmount > 0 &&
    parsedAmount <= 1_000_000 &&
    Math.abs(Math.round(parsedAmount * 100) - parsedAmount * 100) < 1e-8
  const resultingBalance = useMemo(
    () =>
      validAmount
        ? currentBalance + (action === "credit" ? parsedAmount : -parsedAmount)
        : currentBalance,
    [action, currentBalance, parsedAmount, validAmount],
  )

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (submissionInFlight.current) return
    if (!validAmount) {
      toast.error("Enter a valid amount with no more than two decimal places")
      return
    }
    const trimmedReason = reason.trim()
    if (trimmedReason.length < 3) {
      toast.error("Enter a reason for this adjustment")
      return
    }

    submissionInFlight.current = true
    setIsSubmitting(true)
    try {
      pendingRequestId.current ??= crypto.randomUUID()
      const response = await fetch(`/api/admin/customers/${customer.id}/balance`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          amount: parsedAmount,
          reason: trimmedReason,
          requestId: pendingRequestId.current,
        }),
      })
      const result = (await response
        .json()
        .catch((): null => null)) as AdjustmentResponse | null
      if (!response.ok || typeof result?.user?.balance !== "number") {
        throw new Error(result?.error || "Unable to update customer balance")
      }

      onUpdated(result.user.balance)
      pendingRequestId.current = null
      toast.success(
        `${action === "credit" ? "Credit" : "Debit"} applied successfully`,
      )
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to update customer balance",
      )
    } finally {
      submissionInFlight.current = false
      setIsSubmitting(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <div className="rounded-lg border bg-slate-50 p-4 text-sm">
        <p className="font-medium text-slate-900">{customer.name || "Customer"}</p>
        <p className="text-slate-600">{customer.email}</p>
        <div className="mt-3 flex items-center justify-between border-t pt-3">
          <span className="text-slate-600">Current balance</span>
          <span className="font-semibold">{formatCurrency(currentBalance, "GHS")}</span>
        </div>
      </div>

      <fieldset disabled={isSubmitting} className="space-y-2">
        <legend className="text-sm font-medium">Adjustment type</legend>
        <div className="grid grid-cols-2 gap-2">
          {(["credit", "debit"] as const).map((value) => (
            <Button
              key={value}
              type="button"
              variant={action === value ? "default" : "outline"}
              className={action === value ? "bg-emerald-700 hover:bg-emerald-800" : ""}
              onClick={() => {
                pendingRequestId.current = null
                setAction(value)
              }}
              aria-pressed={action === value}
            >
              {value === "credit" ? "Credit customer" : "Debit customer"}
            </Button>
          ))}
        </div>
      </fieldset>

      <div className="space-y-2">
        <Label htmlFor={`balance-amount-${customer.id}`}>Amount (GHS)</Label>
        <Input
          id={`balance-amount-${customer.id}`}
          type="number"
          inputMode="decimal"
          min="0.01"
          max="1000000"
          step="0.01"
          value={amount}
          onChange={(event) => {
            pendingRequestId.current = null
            setAmount(event.target.value)
          }}
          placeholder="0.00"
          disabled={isSubmitting}
          required
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor={`balance-reason-${customer.id}`}>Reason</Label>
        <Input
          id={`balance-reason-${customer.id}`}
          value={reason}
          onChange={(event) => {
            pendingRequestId.current = null
            setReason(event.target.value)
          }}
          minLength={3}
          maxLength={500}
          placeholder="e.g. Refund for unavailable item"
          disabled={isSubmitting}
          required
        />
        <p className="text-xs text-slate-500">Recorded in the balance audit history.</p>
      </div>

      <div className="flex items-center justify-between rounded-lg bg-emerald-50 px-4 py-3 text-sm">
        <span className="text-emerald-800">Resulting balance</span>
        <span className="font-semibold text-emerald-900">
          {formatCurrency(resultingBalance, "GHS")}
        </span>
      </div>

      <Button
        type="submit"
        className="w-full bg-sowgren_Color text-white hover:bg-sowgren_Color/85"
        disabled={isSubmitting || !validAmount || reason.trim().length < 3}
      >
        {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        {isSubmitting ? "Applying adjustment…" : `Apply ${action}`}
      </Button>
    </form>
  )
}
