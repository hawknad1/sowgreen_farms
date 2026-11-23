import { Skeleton } from "@/components/ui/skeleton"

export default function TransactionsLoading() {
  return (
    <div className="space-y-6 p-6" aria-label="Loading transactions">
      <div className="space-y-2"><Skeleton className="h-8 w-48" /><Skeleton className="h-4 w-80" /></div>
      <Skeleton className="h-[390px] w-full rounded-xl" />
      <Skeleton className="h-[480px] w-full rounded-xl" />
    </div>
  )
}
