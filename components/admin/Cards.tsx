import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { formatCurrency } from "@/lib/utils"
import type { DashboardSummary } from "@/types/admin-dashboard"
import { Carrot, CircleDollarSign, ReceiptText, Users } from "lucide-react"

export function Cards({ summary }: { summary: DashboardSummary }) {
  const cards = [
    {
      title: "Total Revenue",
      value: formatCurrency(summary.totalRevenue, "GHS"),
      description: `Across ${summary.paidTransactions} paid ${
        summary.paidTransactions === 1 ? "order" : "orders"
      }`,
      icon: CircleDollarSign,
    },
    {
      title: "Total Customers",
      value: summary.totalCustomers.toLocaleString(),
      description: "Unique customer email addresses",
      icon: Users,
    },
    {
      title: "Total Transactions",
      value: summary.totalTransactions.toLocaleString(),
      description: "All recorded orders",
      icon: ReceiptText,
    },
    {
      title: "Total Products",
      value: summary.totalProducts.toLocaleString(),
      description: "Products in the catalogue",
      icon: Carrot,
    },
  ]

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      {cards.map((card) => {
        const Icon = card.icon
        return (
          <Card key={card.title}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{card.title}</CardTitle>
              <Icon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{card.value}</div>
              <p className="mt-1 text-xs text-muted-foreground">
                {card.description}
              </p>
            </CardContent>
          </Card>
        )
      })}
    </div>
  )
}
