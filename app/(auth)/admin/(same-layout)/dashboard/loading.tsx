import DataSkeletons from "@/components/skeletons/DataSkeletons"
import { Skeleton } from "@/components/ui/skeleton"

export default function Loading() {
  return (
    <main className="w-full px-3 py-4 sm:px-5">
      <Skeleton className="mb-6 h-9 w-52" />
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((item) => (
          <Skeleton key={item} className="h-32 rounded-xl" />
        ))}
      </div>
      <div className="mt-8 rounded-xl border p-4">
        <DataSkeletons />
      </div>
    </main>
  )
}
