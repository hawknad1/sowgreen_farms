import prisma from "@/lib/prismadb"
import { NextRequest, NextResponse } from "next/server"
import { requireRole } from "@/lib/api/authz"
import { parseJsonWithSchema } from "@/lib/api/validation"
import { taxRateSchema } from "@/lib/validations/tax-rate"
import { TaxService } from "@/lib/serviceCharge"
import { isDatabaseUnavailable, logDatabaseFailure } from "@/lib/api/database-errors"

export async function PUT(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params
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
          where: { isActive: true, id: { not: params.id } },
          data: { isActive: false },
        })
      )
    }
    operations.push(
      prisma.taxRate.update({
        where: { id: params.id },
        data: {
          rate,
          country: country ?? null,
          region: region ?? null,
          isActive,
          updatedBy: roleResult.actor.email ?? roleResult.actor.id,
        },
      })
    )
    const results = await prisma.$transaction(operations)
    const taxRate = results[results.length - 1]
    TaxService.invalidateCache()

    return NextResponse.json(taxRate)
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "P2025") {
      return NextResponse.json({ error: "Tax rate not found" }, { status: 404 })
    }
    logDatabaseFailure("Tax rate update", error)
    return NextResponse.json(
      { error: isDatabaseUnavailable(error) ? "Tax service is temporarily unavailable" : "Failed to update tax rate" },
      { status: isDatabaseUnavailable(error) ? 503 : 500 }
    )
  }
}

export async function DELETE(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params
  try {
    const roleResult = await requireRole(["admin", "supervisor"])
    if (!roleResult.ok) return roleResult.response

    await prisma.taxRate.delete({
      where: { id: params.id },
    })
    TaxService.invalidateCache()

    return NextResponse.json({ success: true })
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "P2025") {
      return NextResponse.json({ error: "Tax rate not found" }, { status: 404 })
    }
    logDatabaseFailure("Tax rate deletion", error)
    return NextResponse.json(
      { error: isDatabaseUnavailable(error) ? "Tax service is temporarily unavailable" : "Failed to delete tax rate" },
      { status: isDatabaseUnavailable(error) ? 503 : 500 }
    )
  }
}
