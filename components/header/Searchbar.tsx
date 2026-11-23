"use client"

import type { ProductSearchResult } from "@/lib/product-search"
import { Search, X } from "lucide-react"
import Image from "next/image"
import { useRouter } from "next/navigation"
import {
  FormEvent,
  KeyboardEvent,
  useEffect,
  useRef,
  useState,
} from "react"

const MIN_QUERY_LENGTH = 2
const CACHE_TTL_MS = 5 * 60 * 1_000
const MAX_CACHE_ENTRIES = 50

type CacheEntry = {
  products: ProductSearchResult[]
  expiresAt: number
}

const searchCache = new Map<string, CacheEntry>()

function useDebouncedValue(value: string, delay: number) {
  const [debouncedValue, setDebouncedValue] = useState(value)

  useEffect(() => {
    const timeout = window.setTimeout(() => setDebouncedValue(value), delay)
    return () => window.clearTimeout(timeout)
  }, [delay, value])

  return debouncedValue
}

function readCache(query: string) {
  const entry = searchCache.get(query)
  if (!entry) return null
  if (entry.expiresAt <= Date.now()) {
    searchCache.delete(query)
    return null
  }
  return entry.products
}

function writeCache(query: string, products: ProductSearchResult[]) {
  if (searchCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = searchCache.keys().next().value
    if (oldestKey) searchCache.delete(oldestKey)
  }
  searchCache.set(query, {
    products,
    expiresAt: Date.now() + CACHE_TTL_MS,
  })
}

function HighlightMatch({ text, query }: { text: string; query: string }) {
  const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
  if (!escaped) return <>{text}</>

  return (
    <>
      {text.split(new RegExp(`(${escaped})`, "gi")).map((part, index) =>
        index % 2 === 1 ? (
          <mark
            key={`${part}-${index}`}
            className="bg-transparent font-semibold text-green-700"
          >
            {part}
          </mark>
        ) : (
          <span key={`${part}-${index}`}>{part}</span>
        )
      )}
    </>
  )
}

const Searchbar = ({ onClose }: { onClose?: () => void }) => {
  const router = useRouter()
  const [searchQuery, setSearchQuery] = useState("")
  const [suggestions, setSuggestions] = useState<ProductSearchResult[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(false)
  const [showDropdown, setShowDropdown] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const debouncedQuery = useDebouncedValue(searchQuery.trim(), 250)
  const normalizedQuery = debouncedQuery.toLocaleLowerCase()

  useEffect(() => {
    if (onClose) inputRef.current?.focus()
  }, [onClose])

  useEffect(() => {
    if (normalizedQuery.length < MIN_QUERY_LENGTH) {
      setSuggestions([])
      setLoading(false)
      setError(false)
      setActiveIndex(-1)
      return
    }

    const cached = readCache(normalizedQuery)
    if (cached) {
      setSuggestions(cached)
      setLoading(false)
      setError(false)
      setShowDropdown(true)
      return
    }

    const controller = new AbortController()
    setLoading(true)
    setError(false)
    setShowDropdown(true)

    void fetch(
      `/api/products/search?q=${encodeURIComponent(debouncedQuery)}&limit=8`,
      { signal: controller.signal }
    )
      .then(async (response) => {
        if (!response.ok) throw new Error(`Search failed: ${response.status}`)
        const data = (await response.json()) as {
          products?: ProductSearchResult[]
        }
        return Array.isArray(data.products) ? data.products : []
      })
      .then((products) => {
        writeCache(normalizedQuery, products)
        setSuggestions(products)
        setActiveIndex(-1)
      })
      .catch((requestError: unknown) => {
        if (requestError instanceof DOMException && requestError.name === "AbortError") {
          return
        }
        setSuggestions([])
        setError(true)
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [debouncedQuery, normalizedQuery])

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (!dropdownRef.current?.contains(event.target as Node)) {
        setShowDropdown(false)
        setActiveIndex(-1)
      }
    }

    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [])

  const closeSearch = () => {
    setShowDropdown(false)
    setActiveIndex(-1)
    onClose?.()
  }

  const openProduct = (product: ProductSearchResult) => {
    if (!product.slug) return
    closeSearch()
    router.push(`/products/${product.slug}`)
  }

  const submitSearch = (event?: FormEvent) => {
    event?.preventDefault()
    const query = searchQuery.trim()
    if (query.length < MIN_QUERY_LENGTH) {
      inputRef.current?.focus()
      return
    }

    if (activeIndex >= 0 && suggestions[activeIndex]) {
      openProduct(suggestions[activeIndex])
      return
    }

    closeSearch()
    router.push(`/search?q=${encodeURIComponent(query)}`)
  }

  const viewAllResults = () => {
    const query = searchQuery.trim()
    if (query.length < MIN_QUERY_LENGTH) return
    closeSearch()
    router.push(`/search?q=${encodeURIComponent(query)}`)
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" && suggestions.length) {
      event.preventDefault()
      setShowDropdown(true)
      setActiveIndex((current) => (current + 1) % suggestions.length)
    } else if (event.key === "ArrowUp" && suggestions.length) {
      event.preventDefault()
      setActiveIndex((current) =>
        current <= 0 ? suggestions.length - 1 : current - 1
      )
    } else if (event.key === "Escape") {
      setShowDropdown(false)
      setActiveIndex(-1)
    }
  }

  const clearSearch = () => {
    setSearchQuery("")
    setSuggestions([])
    setError(false)
    setShowDropdown(false)
    setActiveIndex(-1)
    inputRef.current?.focus()
  }

  const canShowDropdown =
    showDropdown && searchQuery.trim().length >= MIN_QUERY_LENGTH

  return (
    <div className="relative w-full" ref={dropdownRef}>
      <form onSubmit={submitSearch} role="search" className="relative">
        <input
          ref={inputRef}
          type="search"
          value={searchQuery}
          onChange={(event) => {
            setSearchQuery(event.target.value)
            setShowDropdown(true)
          }}
          onKeyDown={handleKeyDown}
          onFocus={() =>
            searchQuery.trim().length >= MIN_QUERY_LENGTH &&
            setShowDropdown(true)
          }
          placeholder="Search products or categories..."
          className="w-full rounded-full border border-gray-300 bg-white py-2.5 pl-4 pr-20 text-sm outline-none transition-all focus:border-green-600 focus:ring-2 focus:ring-green-600/20"
          aria-label="Search products"
          aria-expanded={canShowDropdown}
          aria-controls="product-search-results"
          aria-autocomplete="list"
          autoComplete="off"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={clearSearch}
            className="absolute right-10 top-1/2 -translate-y-1/2 p-1 text-gray-400 transition-colors hover:text-gray-700"
            aria-label="Clear search"
          >
            <X className="h-4 w-4" />
          </button>
        )}
        <button
          type="submit"
          className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-green-700 transition-colors hover:text-green-800"
          aria-label="Search"
        >
          <Search className="h-5 w-5" />
        </button>
      </form>

      {canShowDropdown && (
        <div
          id="product-search-results"
          role="listbox"
          className="absolute z-50 mt-2 max-h-96 w-full overflow-hidden rounded-xl border border-gray-200 bg-white shadow-xl"
        >
          {loading ? (
            <div className="space-y-2 p-3" aria-label="Searching products">
              {[0, 1, 2].map((item) => (
                <div key={item} className="flex animate-pulse items-center gap-3 p-2">
                  <div className="h-12 w-12 rounded-lg bg-gray-200" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 w-3/4 rounded bg-gray-200" />
                    <div className="h-3 w-1/2 rounded bg-gray-200" />
                  </div>
                </div>
              ))}
            </div>
          ) : error ? (
            <div className="p-5 text-center text-sm text-gray-600">
              Search is temporarily unavailable. Press Enter to view results.
            </div>
          ) : suggestions.length ? (
            <>
              <div className="border-b border-gray-100 bg-gray-50 px-3 py-2 text-xs font-medium text-gray-500">
                {suggestions.length} suggestion{suggestions.length === 1 ? "" : "s"}
              </div>
              <ul className="max-h-80 overflow-y-auto py-1">
                {suggestions.map((product, index) => (
                  <li key={product.id} role="option" aria-selected={index === activeIndex}>
                    <button
                      type="button"
                      onMouseEnter={() => setActiveIndex(index)}
                      onClick={() => openProduct(product)}
                      className={`flex w-full items-center gap-3 p-3 text-left transition-colors ${
                        index === activeIndex ? "bg-green-50" : "hover:bg-gray-50"
                      }`}
                    >
                      <div className="relative h-12 w-12 flex-shrink-0 overflow-hidden rounded-lg bg-gray-100">
                        {product.imageUrl && (
                          <Image
                            src={product.imageUrl}
                            alt=""
                            fill
                            sizes="48px"
                            className="object-cover"
                          />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-gray-900">
                          <HighlightMatch text={product.title} query={debouncedQuery} />
                        </p>
                        <p className="mt-0.5 truncate text-xs text-gray-500">
                          {product.categoryName}
                        </p>
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                onClick={viewAllResults}
                className="w-full border-t border-gray-100 bg-gray-50 px-3 py-2 text-center text-xs font-medium text-green-700 hover:bg-green-50"
              >
                View all results for “{searchQuery.trim()}”
              </button>
            </>
          ) : (
            <div className="p-6 text-center">
              <p className="text-sm font-medium text-gray-900">No products found</p>
              <p className="mt-1 text-xs text-gray-500">Try a product or category name.</p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default Searchbar
