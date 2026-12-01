import DataSkeletons from "@/components/skeletons/DataSkeletons"
import { Skeleton } from "@/components/ui/skeleton"

export default function DeliveredOrdersLoading() {
  return (
    <div className="space-y-4 p-4" aria-label="Loading delivered orders" aria-busy="true">
      <div className="flex justify-between gap-3">
        <Skeleton className="h-10 w-full max-w-md" />
        <Skeleton className="h-10 w-24 shrink-0" />
      </div>
      <div className="rounded-md border p-3">
        <DataSkeletons />
      </div>
    </div>
  )
}
