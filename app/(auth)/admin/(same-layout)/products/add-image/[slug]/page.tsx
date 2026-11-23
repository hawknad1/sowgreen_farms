import { LoadImagesForm } from "@/components/forms/LoadImagesForm"
import React from "react"

const LoadImagesPage = async ({ params }: { params: Promise<{ slug: string }> }) => {
  const { slug } = await params
  return (
    <div>
      <LoadImagesForm slug={slug} />
    </div>
  )
}

export default LoadImagesPage
