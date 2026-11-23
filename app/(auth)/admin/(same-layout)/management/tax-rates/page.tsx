import prisma from "@/lib/prismadb"
import TaxRateManager from "./TaxRateManager"

export const dynamic = "force-dynamic"

export default async function TaxRatesPage() {
  const rows = await prisma.taxRate.findMany({
    orderBy: [{ isActive: "desc" }, { updatedAt: "desc" }],
  })
  const taxRates = rows.map((taxRate) => ({
    ...taxRate,
    createdAt: taxRate.createdAt.toISOString(),
    updatedAt: taxRate.updatedAt.toISOString(),
  }))
  return <TaxRateManager taxRates={taxRates} />
}
