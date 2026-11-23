import prisma from "@/lib/prismadb"
import { NextResponse } from "next/server"
import { requireRole } from "@/lib/api/authz"

export async function POST(req: Request) {
  const roleResult = await requireRole(["admin", "supervisor"])
  if (!roleResult.ok) return roleResult.response

  const { city, deliveryFee, region } = await req.json()

  if (!city || !deliveryFee || !region) {
    return NextResponse.json(
      { message: "City,region and delivery fee are required" },
      { status: 400 }
    )
  }

  try {
    const newCity = await prisma.citiesWithFees.create({
      data: {
        city,
        deliveryFee: parseFloat(deliveryFee),
        region,
      },
    })
    return NextResponse.json(newCity, { status: 201 })
  } catch (error) {
    console.error("Error adding city:", error)
    return NextResponse.json(
      { message: "Internal server error" },
      { status: 500 }
    )
  }
}

export async function GET() {
  try {
    const cityList = await prisma.citiesWithFees.findMany({
      select: { id: true, city: true, deliveryFee: true, region: true },
      orderBy: [{ region: "asc" }, { city: "asc" }],
    })
    return NextResponse.json(cityList, {
      status: 200,
      headers: { "Cache-Control": "public, max-age=30, stale-while-revalidate=300" },
    })
  } catch {
    return NextResponse.json(
      { message: "Couldnt fetch list of cities" },
      { status: 500 }
    )
  }
}
