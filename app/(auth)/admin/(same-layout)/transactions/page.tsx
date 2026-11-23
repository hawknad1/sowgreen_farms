import TransactionChart from "./TransactionChart"
import TransactionTable from "./TransactionTable"
import { getTransactionChart, getTransactionsPage } from "@/lib/admin/transactions"

export const dynamic = "force-dynamic"

type SearchParams = Promise<{
  page?: string
  query?: string
  paymentAction?: string
}>

const TransactionPage = async ({ searchParams }: { searchParams: SearchParams }) => {
  const params = await searchParams
  const [chart, transactions] = await Promise.all([
    getTransactionChart(),
    getTransactionsPage(params),
  ])

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Transactions</h1>
        <p className="text-sm text-muted-foreground">Paid revenue and the complete order payment history.</p>
      </div>
      <TransactionChart data={chart} />
      <TransactionTable
        data={transactions}
        query={params.query?.trim() ?? ""}
        paymentAction={params.paymentAction?.trim() ?? "all"}
      />
    </div>
  )
}

export default TransactionPage
