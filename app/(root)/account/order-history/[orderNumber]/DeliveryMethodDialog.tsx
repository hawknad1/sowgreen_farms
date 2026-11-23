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
import { Input } from "@/components/ui/input"
import { deliveryMethods } from "@/constants"
import type { CustomerOrderDetail } from "@/types/customer-order-detail"
import { MapPin } from "lucide-react"
import { useRouter } from "next/navigation"
import { useEffect, useMemo, useState } from "react"
import toast from "react-hot-toast"

type City = { id: string; city: string; region: string | null; deliveryFee: number }
type Pickup = { id: string; location: string }

export default function ChangeDeliveryMethodDialog({
  order,
}: {
  order: CustomerOrderDetail
}) {
  const router = useRouter()
  const currentIsHome = order.shippingAddress.deliveryMethod
    .trim()
    .toLowerCase()
    .startsWith("home delivery")
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [type, setType] = useState<"home" | "pickup">(
    currentIsHome ? "home" : "pickup",
  )
  const [cities, setCities] = useState<City[]>([])
  const [pickups, setPickups] = useState<Pickup[]>([])
  const [region, setRegion] = useState(order.shippingAddress.region)
  const [city, setCity] = useState(order.shippingAddress.city)
  const [address, setAddress] = useState(order.shippingAddress.address)
  const [pickupLocation, setPickupLocation] = useState(
    currentIsHome
      ? ""
      : order.shippingAddress.deliveryMethod.replace(/^pickup-?/i, "").trim(),
  )
  const dateOptions = useMemo(
    () =>
      [...new Set([
        order.deliveryDate,
        ...deliveryMethods.map((method) => method.date).filter(Boolean),
      ])].filter(Boolean),
    [order.deliveryDate],
  )
  const [deliveryDate, setDeliveryDate] = useState(
    order.deliveryDate || dateOptions[0] || "",
  )
  const canEdit = order.status === "processing" && order.paymentAction !== "paid"

  useEffect(() => {
    if (!open) return
    const controller = new AbortController()
    Promise.all([
      fetch("/api/cities", { signal: controller.signal }).then((response) => {
        if (!response.ok) throw new Error("Unable to load delivery cities")
        return response.json() as Promise<City[]>
      }),
      fetch("/api/pickup-options", { signal: controller.signal }).then(
        (response) => {
          if (!response.ok) throw new Error("Unable to load pickup locations")
          return response.json() as Promise<Pickup[]>
        },
      ),
    ])
      .then(([cityList, pickupList]) => {
        setCities(cityList)
        setPickups(pickupList)
      })
      .catch((error) => {
        if (!(error instanceof DOMException && error.name === "AbortError")) {
          toast.error(error instanceof Error ? error.message : "Unable to load delivery options")
        }
      })
    return () => controller.abort()
  }, [open])

  const regions = [...new Set(cities.map((item) => item.region).filter(Boolean))] as string[]
  const filteredCities = cities.filter((item) => item.region === region)

  const save = async () => {
    if (!deliveryDate) {
      toast.error("Select a delivery or pickup date")
      return
    }
    if (type === "home" && (!address.trim() || !city || !region)) {
      toast.error("Complete the home delivery address")
      return
    }
    if (type === "pickup" && !pickupLocation) {
      toast.error("Select a pickup location")
      return
    }

    setSaving(true)
    try {
      const response = await fetch(`/api/orders/${order.id}/delivery`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          type === "home"
            ? { type, address, city, region, deliveryDate }
            : { type, pickupLocation, deliveryDate },
        ),
      })
      const result = (await response
        .json()
        .catch((): null => null)) as { message?: string } | null
      if (!response.ok) {
        throw new Error(result?.message || "Unable to update delivery")
      }
      toast.success("Delivery method updated")
      setOpen(false)
      router.refresh()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to update delivery")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" disabled={!canEdit} className="gap-2 text-xs lg:text-sm">
          <MapPin className="h-4 w-4" />
          Change delivery
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Change delivery method</DialogTitle>
          <DialogDescription>
            The delivery fee and amount due will be recalculated automatically.
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-3">
          <button type="button" onClick={() => setType("home")} className={`rounded-lg border p-4 text-left text-sm font-medium ${type === "home" ? "border-sowgren_Color bg-green-50" : "border-gray-200"}`}>Home delivery</button>
          <button type="button" onClick={() => setType("pickup")} className={`rounded-lg border p-4 text-left text-sm font-medium ${type === "pickup" ? "border-sowgren_Color bg-green-50" : "border-gray-200"}`}>Scheduled pickup</button>
        </div>

        {type === "home" ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-1 text-sm sm:col-span-2">
              <span className="font-medium">Address</span>
              <Input value={address} onChange={(event) => setAddress(event.target.value)} maxLength={250} />
            </label>
            <label className="space-y-1 text-sm">
              <span className="font-medium">Region</span>
              <select value={region} onChange={(event) => { setRegion(event.target.value); setCity("") }} className="h-10 w-full rounded-md border bg-white px-3">
                <option value="">Select region</option>
                {regions.map((value) => <option key={value} value={value}>{value}</option>)}
              </select>
            </label>
            <label className="space-y-1 text-sm">
              <span className="font-medium">City</span>
              <select value={city} onChange={(event) => setCity(event.target.value)} disabled={!region} className="h-10 w-full rounded-md border bg-white px-3 disabled:bg-gray-100">
                <option value="">Select city</option>
                {filteredCities.map((value) => <option key={value.id} value={value.city}>{value.city} — GHS {value.deliveryFee.toFixed(2)}</option>)}
              </select>
            </label>
          </div>
        ) : (
          <label className="space-y-1 text-sm">
            <span className="font-medium">Pickup location</span>
            <select value={pickupLocation} onChange={(event) => setPickupLocation(event.target.value)} className="h-10 w-full rounded-md border bg-white px-3">
              <option value="">Select pickup location</option>
              {pickups.map((pickup) => <option key={pickup.id} value={pickup.location}>{pickup.location}</option>)}
            </select>
          </label>
        )}

        <label className="space-y-1 text-sm">
          <span className="font-medium">Date</span>
          <select value={deliveryDate} onChange={(event) => setDeliveryDate(event.target.value)} className="h-10 w-full rounded-md border bg-white px-3">
            <option value="">Select date</option>
            {dateOptions.map((date) => <option key={date} value={date}>{date}</option>)}
          </select>
        </label>

        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)} disabled={saving}>Cancel</Button>
          <Button onClick={save} disabled={saving}>{saving ? "Saving…" : "Save delivery"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
