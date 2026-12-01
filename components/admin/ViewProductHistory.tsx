"use client"

import { lazy, Suspense } from "react"
import { Timer } from "lucide-react"
import { Button } from "../ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "../ui/dialog"
import type { Product } from "@/types"
import { Skeleton } from "../ui/skeleton"

const ProductHistory = lazy(() => import("./ProductHistory"))

interface Props {
  product: Pick<Product, "slug">
  children?: React.ReactNode
  className?: string
}

const ViewProductHistoryDialog = ({ product, className }: Props) => {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button
          variant={"outline"}
          className={`w-full font-medium cursor-pointer ${className}`}
        >
          <div className="flex justify-center items-center gap-2 w-full">
            <Timer className="h-4 w-4 text-gray-700" />
            <span className="text-sm">Product History</span>
          </div>
        </Button>
      </DialogTrigger>
      <DialogContent className="w-full md:max-w-[750px] h-full md:max-h-[90vh] overflow-hidden">
        <DialogHeader className="sr-only">
          <DialogTitle>Product History</DialogTitle>
          <DialogDescription>
            Recorded changes to the product and its variants.
          </DialogDescription>
        </DialogHeader>
        <div className="h-full max-h-[calc(90vh-100px)] overflow-y-auto scrollbar-thin">
          <Suspense fallback={<Skeleton className="h-48 w-full" aria-label="Loading product history" />}>
            <ProductHistory product={product} />
          </Suspense>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export default ViewProductHistoryDialog
