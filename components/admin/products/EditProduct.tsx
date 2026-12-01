"use client"

import { lazy, Suspense, useState } from "react"
import type { AdminProduct } from "@/types/admin-product"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogDescription,
} from "../../ui/dialog"
import { Button } from "../../ui/button"
import { Skeleton } from "../../ui/skeleton"
import { PencilSquareIcon } from "@heroicons/react/20/solid"

const EditProductForm = lazy(() => import("../../forms/EditProductForm"))

interface Props {
  product: AdminProduct
  className?: string
  variant?: "ghost" | "outline"
  children?: React.ReactNode
}

const EditProduct = ({ product, className, variant }: Props) => {
  const [open, setOpen] = useState(false)

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant={variant ?? "outline"}
          className={`w-full font-medium cursor-pointer ${className ?? ""}`}
        >
          <div className="flex justify-center items-center gap-2 w-full">
            <PencilSquareIcon className="h-4 w-4 text-gray-700" />
            <span className="text-sm"> Edit Product</span>
          </div>
        </Button>
      </DialogTrigger>
      <DialogContent className="w-full md:max-w-[750px] h-full md:max-h-[90vh] overflow-hidden">
        <DialogHeader>
          <DialogTitle>Edit Product</DialogTitle>
          <DialogDescription>
            Make changes to your product here. Click save when you're done.
          </DialogDescription>
        </DialogHeader>
        {/* Add scrollable wrapper for the form */}
        <div className="h-full max-h-[calc(90vh-100px)] overflow-y-auto scrollbar-thin">
          <Suspense fallback={<Skeleton className="h-48 w-full" aria-label="Loading product editor" />}>
            {open && <EditProductForm product={product} onSaved={() => setOpen(false)} />}
          </Suspense>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export default EditProduct
