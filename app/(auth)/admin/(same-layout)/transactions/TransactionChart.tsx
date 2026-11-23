"use client"

import * as React from "react"
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/chart"
import { formatCurrency } from "@/lib/utils"
import type { TransactionChartPoint } from "@/types/admin-transactions"

const chartConfig = {
  revenue: { label: "Paid revenue", color: "hsl(var(--chart-1))" },
} satisfies ChartConfig

export default function TransactionChart({ data }: { data: TransactionChartPoint[] }) {
  const [range, setRange] = React.useState("30")
  const visibleData = data.slice(-Number(range))
  const paidTransactions = visibleData.reduce((sum, point) => sum + point.transactions, 0)
  const revenue = visibleData.reduce((sum, point) => sum + point.revenue, 0)

  return (
    <Card>
      <CardHeader className="flex gap-3 space-y-0 border-b py-5 sm:flex-row sm:items-center">
        <div className="grid flex-1 gap-1">
          <CardTitle>Paid transaction revenue</CardTitle>
          <CardDescription>
            {formatCurrency(revenue, "GHS")} from {paidTransactions.toLocaleString()} paid transactions
          </CardDescription>
        </div>
        <Select value={range} onValueChange={setRange}>
          <SelectTrigger className="w-[150px]" aria-label="Chart date range"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="7">Last 7 days</SelectItem>
            <SelectItem value="30">Last 30 days</SelectItem>
            <SelectItem value="90">Last 90 days</SelectItem>
          </SelectContent>
        </Select>
      </CardHeader>
      <CardContent className="px-2 pt-5 sm:px-6">
        <ChartContainer config={chartConfig} className="h-[300px] w-full">
          <AreaChart data={visibleData} margin={{ left: 8, right: 8 }}>
            <defs>
              <linearGradient id="transactionRevenueFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="var(--color-revenue)" stopOpacity={0.35} />
                <stop offset="95%" stopColor="var(--color-revenue)" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} />
            <XAxis
              dataKey="date"
              tickLine={false}
              axisLine={false}
              minTickGap={28}
              tickFormatter={(value) => new Date(`${value}T00:00:00Z`).toLocaleDateString("en-GB", {
                day: "numeric", month: "short", timeZone: "UTC",
              })}
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              width={60}
              tickFormatter={(value) => `GH₵${Number(value).toLocaleString("en-GB")}`}
            />
            <ChartTooltip
              cursor={false}
              content={<ChartTooltipContent
                labelFormatter={(value) => new Date(`${value}T00:00:00Z`).toLocaleDateString("en-GB", {
                  dateStyle: "medium", timeZone: "UTC",
                })}
                formatter={(value) => formatCurrency(Number(value), "GHS")}
              />}
            />
            <Area dataKey="revenue" type="monotone" fill="url(#transactionRevenueFill)" stroke="var(--color-revenue)" strokeWidth={2} />
          </AreaChart>
        </ChartContainer>
      </CardContent>
    </Card>
  )
}
