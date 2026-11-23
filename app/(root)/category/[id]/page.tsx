import { getCategory } from "@/lib/utils"
import React from "react"

const CategoryDetailPage = async ({ params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params
  const category = await getCategory(id)
  return <div>{category}</div>
}

export default CategoryDetailPage
