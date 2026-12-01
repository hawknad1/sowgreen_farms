"use client"

import Image from "next/image"
import { useState } from "react"

export default function AdminProductGallery({ title, images }: { title: string; images: string[] }) {
  const [activeUrl, setActiveUrl] = useState<string | null>(null)
  const selectedUrl = activeUrl && images.includes(activeUrl) ? activeUrl : images[0]

  return (
    <div className="space-y-4">
      <div className="relative aspect-square overflow-hidden rounded-lg bg-gray-50">
        {selectedUrl ? (
          <Image
            src={selectedUrl}
            alt={title}
            fill
            loading="eager"
            sizes="(min-width: 1280px) 520px, (min-width: 1024px) 45vw, 95vw"
            className="object-contain"
          />
        ) : (
          <p className="grid h-full place-items-center text-sm text-muted-foreground">No product image</p>
        )}
      </div>
      {images.length > 1 && (
        <div className="grid grid-cols-4 gap-3">
          {images.map((url, index) => (
            <button
              key={url}
              type="button"
              aria-label={`Show image ${index + 1} of ${images.length}`}
              aria-pressed={selectedUrl === url}
              onClick={() => setActiveUrl(url)}
              className="relative aspect-square overflow-hidden rounded-md aria-pressed:ring-2 aria-pressed:ring-primary"
            >
              <Image src={url} alt="" fill sizes="(min-width: 1024px) 130px, 24vw" className="object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
