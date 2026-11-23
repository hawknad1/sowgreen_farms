"use client"
import AdminProductDetailCard from "@/components/admin/AdminProductDetailCard"
import { Product } from "@/types"
import React, { use, useEffect, useState } from "react"

const AdminProductDetail = ({ params }: { params: Promise<{ slug: string }> }) => {
  const { slug } = use(params)
  const [product, setProduct] = useState<Product | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function getProductDetail() {
      try {
        const res = await fetch(`/api/products/${slug}`, {
          method: "GET",
          cache: "no-store",
        })

        if (res.ok) {
          const productDetail = await res.json()
          setProduct(productDetail)
          setLoading(false)
        }
      } catch (error) {
        console.log(error)
      }
    }
    getProductDetail()
  }, [slug])

  //   if (loading) return <LoadProductDetail />

  return (
    <div className="my-5">
      <AdminProductDetailCard product={product} />
    </div>
  )
}

export default AdminProductDetail
