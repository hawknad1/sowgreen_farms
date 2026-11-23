import prisma from "@/lib/prismadb"
import { TaxService } from "@/lib/serviceCharge"
import { NextResponse } from "next/server"
import { requireRole } from "@/lib/api/authz"
import { parseJsonWithSchema } from "@/lib/api/validation"
import { taxRateSchema } from "@/lib/validations/tax-rate"
import { isDatabaseUnavailable, logDatabaseFailure } from "@/lib/api/database-errors"

// export async function PUT(request: Request) {
//   const { rate, country, region } = await request.json()

//   try {
//     // Deactivate old rates
//     await prisma.taxRate.updateMany({
//       where: { isActive: true },
//       data: { isActive: false },
//     })

//     // Create new active rate
//     const newTaxRate = await prisma.taxRate.create({
//       data: {
//         rate,
//         country,
//         region,
//         isActive: true,
//       },
//     })

//     // Invalidate cache
//     TaxService.invalidateCache()

//     return Response.json({ success: true, taxRate: newTaxRate })
//   } catch (error) {
//     return Response.json(
//       { error: "Failed to update tax rate" },
//       { status: 500 }
//     )
//   }
// }

export async function GET() {
  try {
    const roleResult = await requireRole(["admin", "supervisor"])
    if (!roleResult.ok) return roleResult.response

    const taxRates = await prisma.taxRate.findMany({
      orderBy: [{ isActive: "desc" }, { createdAt: "desc" }],
    })

    // Add headers to prevent caching
    return NextResponse.json(taxRates, {
      headers: {
        "Cache-Control": "no-cache, no-store, must-revalidate",
        Pragma: "no-cache",
        Expires: "0",
      },
    })

    // return NextResponse.json(taxRates)
  } catch (error) {
    logDatabaseFailure("Tax rates query", error)
    return NextResponse.json(
      { error: isDatabaseUnavailable(error) ? "Tax service is temporarily unavailable" : "Failed to fetch tax rates" },
      { status: isDatabaseUnavailable(error) ? 503 : 500 }
    )
  }
}

export async function POST(request: Request) {
  try {
    const roleResult = await requireRole(["admin", "supervisor"])
    if (!roleResult.ok) return roleResult.response

    const parsed = await parseJsonWithSchema(request, taxRateSchema)
    if (!parsed.ok) return parsed.response
    const { rate, country, region, isActive } = parsed.data

    const operations = []
    if (isActive) {
      operations.push(
        prisma.taxRate.updateMany({
          where: { isActive: true },
          data: { isActive: false },
        })
      )
    }
    operations.push(
      prisma.taxRate.create({
        data: {
          rate,
          country: country ?? null,
          region: region ?? null,
          isActive,
          createdBy: roleResult.actor.email ?? roleResult.actor.id,
          updatedBy: roleResult.actor.email ?? roleResult.actor.id,
        },
      })
    )
    const results = await prisma.$transaction(operations)
    const taxRate = results[results.length - 1]
    TaxService.invalidateCache()

    return NextResponse.json(taxRate)
  } catch (error) {
    logDatabaseFailure("Tax rate creation", error)
    return NextResponse.json(
      { error: isDatabaseUnavailable(error) ? "Tax service is temporarily unavailable" : "Failed to create tax rate" },
      { status: isDatabaseUnavailable(error) ? 503 : 500 }
    )
  }
}
