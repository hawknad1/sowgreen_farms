"use client"
import React, { useEffect, useState } from "react"
import ProductsFilteredTable from "../ProductsFilteredTable"

const SaucesCondimentsPage = () => {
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
    <div>
      <ProductsFilteredTable
        products={products}
        loading={loading}
        category="Sauces & Condiments"
      />
    </div>
  )
}

export default SaucesCondimentsPage
