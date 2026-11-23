import { Skeleton } from "@/components/ui/skeleton"

export default function TaxRatesLoading() {
  return <div className="space-y-6 p-6" aria-label="Loading tax and pricing"><div className="flex justify-between"><div className="space-y-2"><Skeleton className="h-8 w-48" /><Skeleton className="h-4 w-80" /></div><Skeleton className="h-10 w-32" /></div><Skeleton className="h-32 w-full rounded-xl" /><Skeleton className="h-80 w-full rounded-xl" /></div>
}
