"use client"

import { CustomerNameSchema } from "@/lib/validations/auth"

import { Avatar } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { formatCurrency } from "@/lib/utils"
import type { AccountProfile } from "@/types/account-profile"
import {
  CalendarDays,
  CreditCard,
  Edit3,
  Loader2,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Save,
  ShoppingBag,
  ShieldCheck,
  UserRound,
  X,
} from "lucide-react"
import Image from "next/image"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useMemo, useState } from "react"
import { toast } from "sonner"

type ProfileForm = Pick<
  AccountProfile,
  | "name"
  | "phone"
  | "dateOfBirth"
  | "address"
  | "city"
  | "region"
  | "country"
  | "whatsappOptIn"
>

function formFromProfile(profile: AccountProfile): ProfileForm {
  return {
    name: profile.name,
    phone: profile.phone,
    dateOfBirth: profile.dateOfBirth,
    address: profile.address,
    city: profile.city,
    region: profile.region,
    country: profile.country,
    whatsappOptIn: profile.whatsappOptIn,
  }
}

export default function ProfileClient({ profile }: { profile: AccountProfile }) {
  const router = useRouter()
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState(() => formFromProfile(profile))

  useEffect(() => {
    if (!editing) setForm(formFromProfile(profile))
  }, [editing, profile])

  const lastCardPayment = useMemo(
    () =>
      profile.recentOrders.find(
        (order) => order.paymentAction === "paid" && order.last4Digits,
      ),
    [profile.recentOrders],
  )

  const update = <Key extends keyof ProfileForm>(
    key: Key,
    value: ProfileForm[Key],
  ) => setForm((current) => ({ ...current, [key]: value }))

  const cancel = () => {
    setForm(formFromProfile(profile))
    setEditing(false)
  }

  const save = async (event: React.FormEvent) => {
    event.preventDefault()
    const name = CustomerNameSchema.safeParse(form.name)
    if (!name.success) {
      toast.error(name.error.issues[0].message)
      return
    }
    setSaving(true)
    try {
      const response = await fetch("/api/account/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, name: name.data }),
      })
      const result = (await response
        .json()
        .catch((): null => null)) as { message?: string; error?: string } | null
      if (!response.ok) {
        throw new Error(
          result?.message || result?.error || "Unable to update your profile",
        )
      }
      toast.success("Profile updated")
      setEditing(false)
      router.refresh()
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to update your profile",
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <main className="min-h-screen bg-gray-50 px-4 py-8 sm:px-6 lg:px-8">
      <form onSubmit={save} className="mx-auto max-w-6xl space-y-6">
        <section className="flex flex-col items-center gap-5 rounded-xl border border-gray-200 bg-white p-6 sm:flex-row">
          <Avatar className="h-24 w-24 border-4 border-white bg-emerald-50 shadow-sm">
            <div className="relative flex h-full w-full items-center justify-center overflow-hidden text-2xl font-semibold text-emerald-800">
              {profile.image ? (
                <Image
                  src={profile.image}
                  alt={profile.name}
                  fill
                  sizes="96px"
                  className="object-cover"
                />
              ) : (
                profile.name.charAt(0).toUpperCase()
              )}
            </div>
          </Avatar>
          <div className="min-w-0 flex-1 text-center sm:text-left">
            <h1 className="truncate text-2xl font-bold text-gray-900">
              {profile.name}
            </h1>
            <p className="truncate text-sm text-gray-500">{profile.email}</p>
            <p className="mt-2 text-xs text-gray-400">
              Customer since{" "}
              {new Intl.DateTimeFormat("en-GH", {
                month: "long",
                year: "numeric",
              }).format(new Date(profile.createdAt))}
            </p>
          </div>
          {editing ? (
            <div className="flex w-full gap-2 sm:w-auto">
              <Button type="button" variant="outline" onClick={cancel} disabled={saving}>
                <X className="mr-2 h-4 w-4" /> Cancel
              </Button>
              <Button type="submit" disabled={saving} className="flex-1 sm:flex-none">
                {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                Save
              </Button>
            </div>
          ) : (
            <Button type="button" onClick={() => setEditing(true)}>
              <Edit3 className="mr-2 h-4 w-4" /> Edit profile
            </Button>
          )}
        </section>

        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <Card>
              <CardHeader><CardTitle className="flex items-center text-lg"><UserRound className="mr-2 h-5 w-5 text-emerald-700" />Personal information</CardTitle></CardHeader>
              <CardContent>
                {editing ? (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Full name" htmlFor="profile-name"><Input id="profile-name" value={form.name} onChange={(event) => update("name", event.target.value)} minLength={2} maxLength={100} required /></Field>
                    <Field label="Email address" htmlFor="profile-email"><Input id="profile-email" value={profile.email} disabled aria-describedby="email-help" /><p id="email-help" className="text-xs text-gray-500">Contact support to change your sign-in email.</p></Field>
                    <Field label="Phone number" htmlFor="profile-phone"><Input id="profile-phone" type="tel" value={form.phone} onChange={(event) => update("phone", event.target.value)} maxLength={20} placeholder="e.g. 024 000 0000" /></Field>
                    <Field label="Date of birth" htmlFor="profile-birth"><Input id="profile-birth" type="date" value={form.dateOfBirth} onChange={(event) => update("dateOfBirth", event.target.value)} max={new Date().toISOString().slice(0, 10)} /></Field>
                  </div>
                ) : (
                  <div className="grid gap-5 sm:grid-cols-2">
                    <Detail icon={UserRound} label="Full name" value={profile.name} />
                    <Detail icon={Mail} label="Email address" value={profile.email} />
                    <Detail icon={Phone} label="Phone number" value={profile.phone || "Not added"} />
                    <Detail icon={CalendarDays} label="Date of birth" value={profile.dateOfBirth ? new Intl.DateTimeFormat("en-GH", { dateStyle: "long" }).format(new Date(profile.dateOfBirth)) : "Not added"} />
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle className="flex items-center text-lg"><MapPin className="mr-2 h-5 w-5 text-emerald-700" />Default delivery address</CardTitle></CardHeader>
              <CardContent>
                {editing ? (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Street address" htmlFor="profile-address" className="sm:col-span-2"><Input id="profile-address" value={form.address} onChange={(event) => update("address", event.target.value)} maxLength={250} /></Field>
                    <Field label="City" htmlFor="profile-city"><Input id="profile-city" value={form.city} onChange={(event) => update("city", event.target.value)} maxLength={100} /></Field>
                    <Field label="Region" htmlFor="profile-region"><Input id="profile-region" value={form.region} onChange={(event) => update("region", event.target.value)} maxLength={100} /></Field>
                    <Field label="Country" htmlFor="profile-country"><Input id="profile-country" value={form.country} onChange={(event) => update("country", event.target.value)} maxLength={100} /></Field>
                  </div>
                ) : profile.address || profile.city ? (
                  <div className="flex gap-3 text-sm text-gray-700"><MapPin className="mt-0.5 h-5 w-5 shrink-0 text-gray-400" /><p>{[profile.address, profile.city, profile.region, profile.country].filter(Boolean).join(", ")}</p></div>
                ) : (
                  <p className="text-sm text-gray-500">No default address saved. Select “Edit profile” to add one.</p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle className="flex items-center text-lg"><CreditCard className="mr-2 h-5 w-5 text-emerald-700" />Payment security</CardTitle></CardHeader>
              <CardContent className="flex gap-3">
                <ShieldCheck className="h-6 w-6 shrink-0 text-emerald-700" />
                <div>
                  <p className="text-sm font-medium text-gray-900">Card details are handled securely by Paystack</p>
                  <p className="mt-1 text-sm text-gray-500">Sowgreen does not collect or store full card numbers on your profile.</p>
                  {lastCardPayment && <p className="mt-3 text-sm text-gray-700">Last payment: {lastCardPayment.cardType?.toUpperCase() ?? "Card"} ending in {lastCardPayment.last4Digits}</p>}
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="space-y-6">
            <Card>
              <CardHeader><CardTitle className="flex items-center text-lg"><MessageCircle className="mr-2 h-5 w-5 text-emerald-700" />Order notifications</CardTitle></CardHeader>
              <CardContent>
                <div className="flex items-center justify-between gap-4">
                  <div><p className="text-sm font-medium">WhatsApp updates</p><p className="mt-1 text-xs text-gray-500">Receive delivery and status messages.</p></div>
                  <Switch checked={editing ? form.whatsappOptIn : profile.whatsappOptIn} onCheckedChange={(checked) => update("whatsappOptIn", checked)} disabled={!editing} aria-label="WhatsApp order updates" />
                </div>
              </CardContent>
            </Card>

            {profile.balance !== 0 && (
              <Card><CardContent className="pt-6"><p className="text-xs font-medium uppercase tracking-wide text-gray-500">Account {profile.balance > 0 ? "credit" : "debit"}</p><p className={`mt-2 text-2xl font-bold ${profile.balance > 0 ? "text-emerald-700" : "text-red-700"}`}>{formatCurrency(Math.abs(profile.balance), "GHS")}</p></CardContent></Card>
            )}

            <Card>
              <CardHeader><CardTitle className="flex items-center text-lg"><ShoppingBag className="mr-2 h-5 w-5 text-emerald-700" />Recent orders</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                {profile.recentOrders.length > 0 ? profile.recentOrders.map((order) => (
                  <Link key={order.id} href={`/account/order-history/${order.orderNumber}`} className="block rounded-lg border p-3 transition-colors hover:bg-gray-50">
                    <div className="flex items-start justify-between gap-3"><div><p className="text-sm font-semibold text-gray-900">{order.orderNumber}</p><p className="mt-1 text-xs text-gray-500">{new Intl.DateTimeFormat("en-GH", { dateStyle: "medium" }).format(new Date(order.createdAt))} · {order.itemCount} {order.itemCount === 1 ? "item" : "items"}</p></div><Status status={order.status} /></div>
                    <p className="mt-3 text-sm font-medium">{formatCurrency(order.total + order.deliveryFee, "GHS")}</p>
                  </Link>
                )) : <p className="py-4 text-center text-sm text-gray-500">No orders yet.</p>}
                <Button asChild variant="outline" className="w-full"><Link href="/account/order-history">View all orders</Link></Button>
              </CardContent>
            </Card>
          </div>
        </div>
      </form>
    </main>
  )
}

function Field({ label, htmlFor, className = "", children }: { label: string; htmlFor: string; className?: string; children: React.ReactNode }) {
  return <div className={`space-y-2 ${className}`}><Label htmlFor={htmlFor}>{label}</Label>{children}</div>
}

function Detail({ icon: Icon, label, value }: { icon: typeof UserRound; label: string; value: string }) {
  return <div className="flex gap-3"><Icon className="mt-0.5 h-5 w-5 shrink-0 text-gray-400" /><div className="min-w-0"><p className="text-xs font-medium uppercase tracking-wide text-gray-500">{label}</p><p className="mt-1 break-words text-sm text-gray-900">{value}</p></div></div>
}

function Status({ status }: { status: string }) {
  const color = status === "delivered" ? "bg-emerald-50 text-emerald-700" : status === "cancelled" ? "bg-red-50 text-red-700" : status === "confirmed" ? "bg-blue-50 text-blue-700" : "bg-amber-50 text-amber-700"
  return <span className={`rounded-full px-2 py-1 text-[11px] font-medium capitalize ${color}`}>{status.replace("-", " ")}</span>
}
