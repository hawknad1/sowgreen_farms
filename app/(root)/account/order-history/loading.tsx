import { Skeleton } from "@/components/ui/skeleton"

export default function OrderHistoryLoading() {
  return (
    <div className="container mx-auto px-4 py-10 lg:px-8 lg:py-14" aria-label="Loading order history">
      <div className="mx-auto max-w-4xl space-y-8">
        <div className="space-y-3"><Skeleton className="h-8 w-48" /><Skeleton className="h-5 w-full max-w-xl" /></div>
        <div className="space-y-2 rounded-md border p-3">
          <Skeleton className="h-10 w-full" />
          {Array.from({ length: 6 }, (_, index) => <Skeleton key={index} className="h-14 w-full" />)}
        </div>
      </div>
    </div>
  )
}
