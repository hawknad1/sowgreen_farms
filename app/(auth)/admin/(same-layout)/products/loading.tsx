import DataSkeletons from "@/components/skeletons/DataSkeletons"
import { Skeleton } from "@/components/ui/skeleton"

export default function Loading() {
  return (
    <div className="p-4" role="status" aria-label="Loading inventory">
      <div className="flex items-center gap-5 py-4">
        <Skeleton className="mr-auto h-10 w-full max-w-sm" />
        <Skeleton className="h-10 w-36" />
        <Skeleton className="h-10 w-20" />
      </div>
      <div className="rounded-md border p-4">
        <Skeleton className="mb-4 h-8 w-full" />
        <DataSkeletons />
      </div>
    </div>
  )
}
