import { NextResponse } from "next/server"
import { TaxService } from "@/lib/serviceCharge"
import { isDatabaseUnavailable, logDatabaseFailure } from "@/lib/api/database-errors"

export async function GET() {
  try {
    const tax = await TaxService.getCurrentTaxState()
    return NextResponse.json(
      {
        rate: tax.rate,
        version: `${tax.id ?? "none"}:${tax.updatedAt ?? "none"}:${tax.rate}`,
      },
      { headers: { "Cache-Control": "no-store, must-revalidate" } }
    )
  } catch (error) {
    logDatabaseFailure("Active tax rate query", error)
    return NextResponse.json(
      { error: isDatabaseUnavailable(error) ? "Tax service is temporarily unavailable" : "Couldn't fetch tax rate" },
      { status: isDatabaseUnavailable(error) ? 503 : 500 }
    )
  }
}
