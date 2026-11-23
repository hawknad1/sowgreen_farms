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
import { formatCurrency } from "@/lib/utils"
import type { CustomerOrderDetail } from "@/types/customer-order-detail"
import { Loader2, Pencil, Plus, Search, Trash2 } from "lucide-react"
import Image from "next/image"
import { useRouter } from "next/navigation"
import { useEffect, useMemo, useState } from "react"
import toast from "react-hot-toast"

type VariantOption = {
  id: string
  price: number
  weight: number | null
  unit: string | null
}

type EditableItem = {
  key: string
  productId: string
  title: string
  imageUrl: string
  quantity: number
  stock: number
  variantId: string
  variants: VariantOption[]
}

type SearchProduct = {
  id: string
  title: string
  imageUrl: string
  images?: Array<{ url?: string }>
  quantity: number
  price?: number | null
  isInStock: string
  variants: VariantOption[]
}

function initialItems(order: CustomerOrderDetail): EditableItem[] {
  return order.products.map((item) => ({
    key: item.id,
    productId: item.productId,
    title: item.product.title,
    imageUrl: item.product.images[0]?.url || item.product.imageUrl,
    quantity: item.quantity,
    stock: item.product.stock,
    variantId: item.variantId ?? item.product.variants[0]?.id ?? "base",
    variants: item.product.variants,
  }))
}

export default function EditOrderProductsDialog({
  order,
}: {
  order: CustomerOrderDetail
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [items, setItems] = useState(() => initialItems(order))
  const [query, setQuery] = useState("")
  const [results, setResults] = useState<SearchProduct[]>([])
  const [searching, setSearching] = useState(false)
  const [searchVariants, setSearchVariants] = useState<Record<string, string>>({})
  const canEdit = order.status === "processing" && order.paymentAction !== "paid"

  useEffect(() => {
    if (!open) return
    setItems(initialItems(order))
  }, [open, order])

  useEffect(() => {
    const term = query.trim()
    if (!open || term.length < 2) {
      setResults([])
      setSearching(false)
      return
    }
    const controller = new AbortController()
    const timer = window.setTimeout(async () => {
      setSearching(true)
      try {
        const response = await fetch(`/api/products?query=${encodeURIComponent(term)}`, {
          signal: controller.signal,
        })
        if (!response.ok) throw new Error("Search is temporarily unavailable")
        const products = (await response.json()) as SearchProduct[]
        const available = products
          .filter(
            (product) =>
              product.isInStock !== "out-of-stock" && product.quantity > 0,
          )
          .slice(0, 20)
        setResults(available)
        setSearchVariants((current) => {
          const next = { ...current }
          for (const product of available) {
            const variants = optionsFor(product)
            if (!next[product.id] && variants[0]) next[product.id] = variants[0].id
          }
          return next
        })
      } catch (error) {
        if (!(error instanceof DOMException && error.name === "AbortError")) {
          toast.error(error instanceof Error ? error.message : "Unable to search")
        }
      } finally {
        if (!controller.signal.aborted) setSearching(false)
      }
    }, 300)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [open, query])

  const subtotal = useMemo(
    () =>
      items.reduce((sum, item) => {
        const variant = item.variants.find((option) => option.id === item.variantId)
        return sum + (variant?.price ?? 0) * item.quantity
      }, 0),
    [items],
  )

  const updateQuantity = (key: string, quantity: number) => {
    setItems((current) =>
      current.map((item) =>
        item.key === key
          ? { ...item, quantity: Math.min(item.stock, Math.max(1, quantity || 1)) }
          : item,
      ),
    )
  }

  const addProduct = (product: SearchProduct) => {
    const variants = optionsFor(product)
    const variantId = searchVariants[product.id] ?? variants[0]?.id
    if (!variantId) return
    if (
      items.some(
        (item) => item.productId === product.id && item.variantId === variantId,
      )
    ) {
      toast.error("That product option is already in the order")
      return
    }
    setItems((current) => [
      ...current,
      {
        key: `${product.id}:${variantId}:${Date.now()}`,
        productId: product.id,
        title: product.title,
        imageUrl: product.images?.[0]?.url || product.imageUrl,
        quantity: 1,
        stock: product.quantity,
        variantId,
        variants,
      },
    ])
    setQuery("")
    setResults([])
  }

  const save = async () => {
    if (items.length === 0) {
      toast.error("An order must contain at least one product")
      return
    }
    setSaving(true)
    try {
      const response = await fetch(`/api/orders/${order.id}/items`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: items.map((item) => ({
            productId: item.productId,
            variantId: item.variantId === "base" ? null : item.variantId,
            quantity: item.quantity,
          })),
        }),
      })
      const result = (await response
        .json()
        .catch((): null => null)) as { message?: string } | null
      if (!response.ok) throw new Error(result?.message || "Unable to update order")
      toast.success("Order products updated")
      setOpen(false)
      router.refresh()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to update order")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" disabled={!canEdit} className="gap-2 text-xs lg:text-sm">
          <Pencil className="h-4 w-4" />
          Edit products
        </Button>
      </DialogTrigger>
      <DialogContent className="flex max-h-[90dvh] max-w-3xl flex-col overflow-hidden">
        <DialogHeader>
          <DialogTitle>Edit order products</DialogTitle>
          <DialogDescription>
            Prices and availability are verified again when you save.
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto pr-1">
          <div className="relative">
            <Search className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search for another product"
              className="pl-9"
            />
          </div>
          {(searching || results.length > 0) && (
            <div className="space-y-2 rounded-lg border bg-gray-50 p-2">
              {searching ? (
                <div className="flex justify-center p-4"><Loader2 className="h-5 w-5 animate-spin" /></div>
              ) : (
                results.map((product) => {
                  const variants = optionsFor(product)
                  return (
                    <div key={product.id} className="flex items-center gap-3 rounded-md bg-white p-2">
                      <div className="relative h-12 w-12 shrink-0"><Image src={product.images?.[0]?.url || product.imageUrl} alt="" fill sizes="48px" className="object-contain" /></div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{product.title}</p>
                        <select
                          className="mt-1 h-8 max-w-full rounded border bg-white px-2 text-xs"
                          value={searchVariants[product.id] ?? variants[0]?.id}
                          onChange={(event) => setSearchVariants((current) => ({ ...current, [product.id]: event.target.value }))}
                          aria-label={`Choose ${product.title} option`}
                        >
                          {variants.map((variant) => <option key={variant.id} value={variant.id}>{variantLabel(variant)}</option>)}
                        </select>
                      </div>
                      <Button size="sm" variant="outline" onClick={() => addProduct(product)}><Plus className="mr-1 h-4 w-4" />Add</Button>
                    </div>
                  )
                })
              )}
            </div>
          )}

          <div className="space-y-2">
            {items.map((item) => {
              const variant = item.variants.find((option) => option.id === item.variantId)
              return (
                <div key={item.key} className="flex flex-wrap items-center gap-3 rounded-lg border p-3">
                  <div className="relative h-14 w-14 shrink-0"><Image src={item.imageUrl} alt="" fill sizes="56px" className="object-contain" /></div>
                  <div className="min-w-[150px] flex-1">
                    <p className="truncate text-sm font-medium">{item.title}</p>
                    <select
                      className="mt-1 h-8 max-w-full rounded border bg-white px-2 text-xs"
                      value={item.variantId}
                      onChange={(event) => setItems((current) => current.map((candidate) => candidate.key === item.key ? { ...candidate, variantId: event.target.value } : candidate))}
                      aria-label={`Choose ${item.title} option`}
                    >
                      {item.variants.map((option) => <option key={option.id} value={option.id}>{variantLabel(option)}</option>)}
                    </select>
                  </div>
                  <div className="flex items-center rounded-md border">
                    <Button type="button" variant="ghost" size="icon" onClick={() => updateQuantity(item.key, item.quantity - 1)} disabled={item.quantity <= 1}>−</Button>
                    <Input type="number" min={1} max={item.stock} value={item.quantity} onChange={(event) => updateQuantity(item.key, Number(event.target.value))} className="h-9 w-14 border-0 text-center" aria-label={`${item.title} quantity`} />
                    <Button type="button" variant="ghost" size="icon" onClick={() => updateQuantity(item.key, item.quantity + 1)} disabled={item.quantity >= item.stock}>+</Button>
                  </div>
                  <p className="w-20 text-right text-sm font-semibold">{formatCurrency((variant?.price ?? 0) * item.quantity, "GHS")}</p>
                  <Button type="button" variant="ghost" size="icon" className="text-red-600" onClick={() => setItems((current) => current.filter((candidate) => candidate.key !== item.key))} aria-label={`Remove ${item.title}`}><Trash2 className="h-4 w-4" /></Button>
                </div>
              )
            })}
          </div>
        </div>

        <DialogFooter className="border-t pt-4 sm:justify-between">
          <div className="mr-auto text-sm"><span className="text-gray-500">New subtotal: </span><strong>{formatCurrency(subtotal, "GHS")}</strong></div>
          <Button variant="outline" onClick={() => setOpen(false)} disabled={saving}>Cancel</Button>
          <Button onClick={save} disabled={saving || items.length === 0}>{saving ? "Saving…" : "Save products"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function optionsFor(product: SearchProduct): VariantOption[] {
  if (product.variants?.length) return product.variants
  return typeof product.price === "number"
    ? [{ id: "base", price: product.price, weight: null, unit: null }]
    : []
}

function variantLabel(variant: VariantOption) {
  const size =
    variant.weight == null ? "" : ` / ${variant.weight}${variant.unit ?? ""}`
  return `${formatCurrency(variant.price, "GHS")}${size}`
}
