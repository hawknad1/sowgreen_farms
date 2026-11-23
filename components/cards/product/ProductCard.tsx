"use client"

import { Skeleton } from "@/components/ui/skeleton"
import { formatWeight } from "@/lib/formatWeight"
import { useCartStore, useWishlistStore } from "@/store"
import type { Product } from "@/types"
import { Heart, Leaf, Minus, Plus, Star } from "lucide-react"
import Image from "next/image"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import toast from "react-hot-toast"

interface ProductCardProps {
  data: Product
  loading?: boolean
}

function formatProductWeight(weight?: number, unit?: string) {
  if (!weight) return null
  const normalizedUnit = unit?.trim().toLowerCase() ?? ""

  if (normalizedUnit === "kg" && weight < 1) {
    return `${Math.round(weight * 1_000)} g`
  }

  const formattedWeight = formatWeight(weight)
  return normalizedUnit
    ? `${formattedWeight} ${normalizedUnit}`
    : formattedWeight
}

function formatCardPrice(amount?: number | null) {
  if (amount === undefined || amount === null) return "Price unavailable"
  return `GHS ${amount.toFixed(2)}`
}

const ProductCard = ({ data, loading = false }: ProductCardProps) => {
  const router = useRouter()
  const { cart, addToCart, updateCartItem, removeFromCart } = useCartStore()
  const { addToWishlist, removeFromWishlist, isInWishlist, status } =
    useWishlistStore()
  const [isWishlisted, setIsWishlisted] = useState(false)
  const [imageLoading, setImageLoading] = useState(true)

  useEffect(() => {
    setIsWishlisted(isInWishlist(data.id))
  }, [data.id, isInWishlist])

  if (loading) {
    return (
      <div className="h-full w-full overflow-hidden rounded-xl border border-gray-200 bg-white p-3">
        <Skeleton className="aspect-[4/3] w-full rounded-lg" />
        <div className="space-y-3 pb-1 pt-3">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-6 w-3/4" />
          <div className="flex justify-between">
            <Skeleton className="h-5 w-16" />
            <Skeleton className="h-5 w-24" />
          </div>
          <div className="flex items-end justify-between border-t border-gray-100 pt-3">
            <Skeleton className="h-7 w-28" />
            <Skeleton className="h-10 w-10 rounded-lg" />
          </div>
        </div>
      </div>
    )
  }

  const variants = data.variants ?? []
  const firstVariant = variants[0]
  const isOutOfStock = data.isInStock === "out-of-stock" || data.quantity <= 0
  const discount = isOutOfStock ? null : data.discount
  const hasDiscount = Boolean(discount && firstVariant?.discountedPrice)
  const primaryImage = data.imageUrl || data.images?.[0]?.url || ""
  const productHref = data.slug ? `/products/${data.slug}` : "/products"
  const weightLabel = formatProductWeight(
    firstVariant?.weight,
    firstVariant?.unit,
  )
  const rating = data.rating
    ? Math.min(5, Math.max(0, Math.round(data.rating)))
    : null
  const partnerName = data.partner?.brand || data.partner?.owner
  const existingCartItem = firstVariant
    ? cart.find((item) => item.variantId === firstVariant.id)
    : undefined
  const cartQuantity = existingCartItem?.quantity ?? 0

  const toggleWishlist = async () => {
    if (status === "loading") return

    try {
      if (isWishlisted) {
        await removeFromWishlist(data.id)
        setIsWishlisted(false)
        toast.success("Removed from wishlist")
      } else {
        await addToWishlist(data)
        setIsWishlisted(true)
        toast.success("Added to wishlist")
      }
    } catch {
      toast.error("Failed to update wishlist")
    }
  }

  const handleAddToCart = () => {
    if (isOutOfStock) return

    if (variants.length !== 1) {
      router.push(productHref)
      return
    }

    const variant = variants[0]
    addToCart({
      variantId: variant.id,
      productId: data.id,
      weight: variant.weight,
      price: variant.discountedPrice || variant.price,
      unit: variant.unit,
      product: data,
      quantity: 1,
    })
    toast.success("Added to cart")
  }

  const handleQuantityChange = (change: -1 | 1) => {
    if (!firstVariant || !existingCartItem) return

    if (change === -1 && cartQuantity === 1) {
      removeFromCart(firstVariant.id)
      return
    }

    if (change === 1 && cartQuantity >= data.quantity) return
    updateCartItem(firstVariant.id, change)
  }

  return (
    <article className="flex h-full w-full flex-col overflow-hidden rounded-xl border border-gray-200 bg-white p-3 transition-colors hover:border-green-300">
      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg bg-gray-50">
        <Link
          href={productHref}
          className="absolute inset-0 z-10"
          aria-label={`View ${data.title}`}
        />

        {imageLoading && primaryImage && (
          <div className="absolute inset-0 animate-pulse bg-gray-100" />
        )}

        {primaryImage ? (
          <Image
            src={primaryImage}
            alt={data.title}
            fill
            sizes="(max-width: 640px) 90vw, (max-width: 1024px) 45vw, 280px"
            className={`object-contain p-3 ${
              imageLoading ? "opacity-0" : "opacity-100"
            }`}
            onLoad={() => setImageLoading(false)}
          />
        ) : (
          <div className="flex h-full items-center justify-center text-green-200">
            <Leaf className="h-16 w-16" />
          </div>
        )}

        <button
          type="button"
          onClick={toggleWishlist}
          disabled={status === "loading"}
          className="absolute right-2.5 top-2.5 z-20 flex h-9 w-9 items-center justify-center rounded-full border border-gray-200 bg-white text-green-800 transition-colors hover:border-green-300 hover:bg-green-50 disabled:cursor-wait disabled:opacity-60"
          aria-label={isWishlisted ? "Remove from wishlist" : "Add to wishlist"}
          aria-pressed={isWishlisted}
        >
          <Heart
            className={`h-5 w-5 ${
              isWishlisted ? "fill-green-800" : "fill-white"
            }`}
          />
        </button>

        <div className="absolute left-3 top-3 z-20 flex flex-col gap-1">
          {isOutOfStock ? (
            <span className="rounded-md bg-gray-800 px-2 py-1 text-[10px] font-semibold text-white">
              Out of stock
            </span>
          ) : discount ? (
            <span className="rounded-md bg-amber-500 px-2 py-1 text-[10px] font-semibold text-white">
              {discount}% OFF
            </span>
          ) : null}
        </div>
      </div>

      <div className="flex flex-1 flex-col pb-1 pt-3">
        {partnerName && (
          <p className="mb-1 truncate text-[9px] font-mono uppercase tracking-wide text-gray-500">
            {partnerName}
          </p>
        )}

        <Link href={productHref} className="w-fit max-w-full">
          <h3 className="line-clamp-2 min-h-12 text-lg font-semibold leading-6 text-gray-900 transition-colors hover:text-green-800">
            {data.title}
          </h3>
        </Link>

        <div className="mt-2 w-fit max-w-full text-xs font-medium text-green-700">
          <span className="flex items-center gap-1.5 truncate">
            <Leaf className="h-3.5 w-3.5 flex-shrink-0" />
            <span className="truncate">{data.categoryName}</span>
          </span>
        </div>

        <div className="mt-3 flex min-h-5 items-center justify-between gap-2">
          <p className="whitespace-nowrap text-sm font-medium text-gray-500">
            {weightLabel ?? "Multiple sizes"}
          </p>
          {rating && (
            <div
              className="flex items-center gap-1 text-xs font-medium text-gray-600"
              aria-label={`${rating} out of 5 stars`}
            >
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
              <span>{rating.toFixed(1)}</span>
            </div>
          )}
        </div>

        <div className="mt-auto flex items-end justify-between gap-3 border-t border-gray-100 pt-3">
          <div className="min-w-0">
            <p className="truncate text-lg font-bold text-green-900">
              {formatCardPrice(
                hasDiscount
                  ? firstVariant?.discountedPrice
                  : firstVariant?.price,
              )}
            </p>
            {hasDiscount && (
              <p className="mt-0.5 text-xs font-medium text-gray-400 line-through">
                {formatCardPrice(firstVariant?.price)}
              </p>
            )}
          </div>

          {firstVariant && cartQuantity > 0 ? (
            <div
              className="flex h-10 flex-shrink-0 items-center overflow-hidden rounded-lg border border-green-800 bg-white text-green-900"
              aria-label={`${cartQuantity} ${data.title} in cart`}
            >
              <button
                type="button"
                onClick={() => handleQuantityChange(-1)}
                className="flex h-full w-9 items-center justify-center transition-colors hover:bg-green-50"
                aria-label={`Remove one ${data.title}`}
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="min-w-7 text-center text-sm font-semibold tabular-nums">
                {cartQuantity}
              </span>
              <button
                type="button"
                onClick={() => handleQuantityChange(1)}
                disabled={cartQuantity >= data.quantity}
                className="flex h-full w-9 items-center justify-center transition-colors hover:bg-green-50 disabled:cursor-not-allowed disabled:opacity-35"
                aria-label={`Add one more ${data.title}`}
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleAddToCart}
              disabled={isOutOfStock || variants.length === 0}
              className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg bg-green-900 text-white transition-colors hover:bg-green-800 disabled:cursor-not-allowed disabled:bg-gray-300"
              aria-label={
                isOutOfStock
                  ? "Out of stock"
                  : variants.length === 0
                    ? "No purchase option available"
                    : "Add to cart"
              }
            >
              <Plus className="h-5 w-5" />
            </button>
          )}
        </div>
      </div>
    </article>
  )
}

export default ProductCard
