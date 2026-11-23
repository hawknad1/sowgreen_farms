import { Skeleton } from "@/components/ui/skeleton"

export default function CategoriesLoading() {
  return <div className="space-y-6 p-6" aria-label="Loading categories"><div className="flex justify-between"><div className="space-y-2"><Skeleton className="h-8 w-40" /><Skeleton className="h-4 w-80" /></div><Skeleton className="h-10 w-32" /></div><div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 6 }, (_, index) => <Skeleton key={index} className="h-32 rounded-xl" />)}</div></div>
}
