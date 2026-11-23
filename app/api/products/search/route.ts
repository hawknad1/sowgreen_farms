import {
  isDatabaseUnavailable,
  logDatabaseFailure,
} from "@/lib/api/database-errors"
import { searchProducts } from "@/lib/product-search"
import { NextRequest, NextResponse } from "next/server"

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams.get("q")?.trim() ?? ""
  const requestedLimit = Number(request.nextUrl.searchParams.get("limit") ?? 8)

  if (query.length < 2) {
    return NextResponse.json({ products: [] })
  }
  if (query.length > 80) {
    return NextResponse.json({ error: "Search query is too long" }, { status: 400 })
  }

  const limit = Number.isFinite(requestedLimit) ? requestedLimit : 8

  try {
    const products = await searchProducts(query, limit)
    const response = NextResponse.json({ products })
    response.headers.set(
      "Cache-Control",
      "public, max-age=30, stale-while-revalidate=300"
    )
    return response
  } catch (error) {
    logDatabaseFailure("Product search", error)
    const unavailable = isDatabaseUnavailable(error)
    return NextResponse.json(
      {
        error: unavailable
          ? "Search is temporarily unavailable"
          : "Unable to search products",
      },
      { status: unavailable ? 503 : 500 }
    )
  }
}
