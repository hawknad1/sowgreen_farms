"use client"
import React, { useEffect, useState } from "react"
import dynamic from "next/dynamic"

const ProductDataTable = dynamic(() => import("./data-table"), {
  ssr: false,
  loading: () => <div className="p-6">Loading products…</div>,
})

const AdminProducts = () => {
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function getProductList() {
      try {
        const res = await fetch("/api/products?view=inventory", {
          method: "GET",
          cache: "no-store",
        })

        if (res.ok) {
          const products = await res.json()
          setProducts(products)
          setLoading(false)
        }
      } catch (error) {
        console.log(error)
      }
    }
    getProductList()
  }, [])

  return (
    <div className="h-screen">
      <ProductDataTable products={products} loading={loading} />
    </div>
  )
}

export default AdminProducts
