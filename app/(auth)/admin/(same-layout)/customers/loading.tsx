import DataSkeletons from "@/components/skeletons/DataSkeletons"
import { Skeleton } from "@/components/ui/skeleton"

export default function CustomersLoading() {
  return (
    <div className="space-y-4 p-7" aria-label="Loading customers">
      <div className="flex items-center justify-between">
        <Skeleton className="h-10 w-full max-w-sm" />
        <Skeleton className="h-10 w-28" />
      </div>
      <div className="rounded-md border p-3">
        <DataSkeletons />
      </div>
    </div>
  )
}
