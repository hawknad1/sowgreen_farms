import { Cards } from "@/components/admin/Cards"
import OrdersDataTable from "@/components/admin/orders/OrdersDataTable"
import {
  getAdminOrdersPage,
  getDashboardSummary,
} from "@/lib/admin/dashboard"

interface DashboardSearchParams {
  page?: string
  query?: string
  status?: string
  sort?: string
  direction?: string
}

export default async function Dashboard({
  searchParams,
}: {
  searchParams: Promise<DashboardSearchParams>
}) {
  const params = await searchParams
  const [summary, ordersPage] = await Promise.all([
    getDashboardSummary(),
    getAdminOrdersPage(params),
  ])

  return (
    <main className="w-full px-3 py-4 sm:px-5">
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Store performance and recent orders.
        </p>
      </div>
      <Cards summary={summary} />
      <OrdersDataTable
        order={ordersPage.orders}
        pagination={ordersPage}
        query={params.query ?? ""}
        status={params.status ?? ""}
        sort={params.sort ?? "createdAt"}
        direction={params.direction === "asc" ? "asc" : "desc"}
      />
    </main>
  )
}
