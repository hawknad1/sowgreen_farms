"use client"

import { useEffect } from "react"
import { CART_STORAGE_KEY, useCartStore } from "@/store"

export default function CartSync(): null {
  useEffect(() => {
    const syncCart = () => useCartStore.getState().syncCart()
    const onStorage = (event: StorageEvent) => {
      if (
        event.storageArea === window.localStorage &&
        (event.key === CART_STORAGE_KEY || event.key === null)
      ) {
        syncCart()
      }
    }

    window.addEventListener("storage", onStorage)
    window.addEventListener("pageshow", syncCart)
    syncCart()

    return () => {
      window.removeEventListener("storage", onStorage)
      window.removeEventListener("pageshow", syncCart)
    }
  }, [])

  return null
}
