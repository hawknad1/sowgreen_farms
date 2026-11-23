import { Prisma } from "@prisma/client"
import prisma from "@/lib/prismadb"
import { getProductCollectionCategories } from "@/lib/product-collections"
import { TaxService } from "@/lib/serviceCharge"
import type { Product } from "@/types"

export const CATALOG_PAGE_SIZE = 12

export const CATALOG_SORTS = [
  "alphabetical",
  "popularity",
  "price-low",
  "price-high",
  "newest",
] as const

export type CatalogSort = (typeof CATALOG_SORTS)[number]

interface CatalogQuery {
  page?: string | number
  sort?: string
  category?: string
  collection?: string
  discounted?: boolean
  minDiscount?: string | number
}

export interface CatalogPage {
  products: Product[]
  page: number
  pageSize: number
  total: number
  totalPages: number
  sort: CatalogSort
}

function normalizePositiveInteger(value: string | number | undefined) {
  const parsed = Number(value)
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : 1
}

function normalizeDiscount(value: string | number | undefined) {
  const parsed = Number(value)
  return Number.isFinite(parsed) && parsed > 0 && parsed <= 100
    ? Math.floor(parsed)
    : undefined
}

function normalizeSort(value?: string): CatalogSort {
  return CATALOG_SORTS.includes(value as CatalogSort)
    ? (value as CatalogSort)
    : "alphabetical"
}

function buildWhere(query: CatalogQuery): Prisma.ProductWhereInput {
  const where: Prisma.ProductWhereInput = {}
  const collectionCategories = getProductCollectionCategories(query.collection)
  const category = query.category?.trim().slice(0, 100)
  const minDiscount = normalizeDiscount(query.minDiscount)

  if (collectionCategories) {
    where.categoryName = { in: [...collectionCategories] }
  }

  if (category && category !== "All Category" && category !== "All Categories") {
    where.categoryName = category
  }

  if (minDiscount) {
    where.discount = { gte: minDiscount }
  } else if (query.discounted) {
    where.discount = { gt: 0 }
  }

  return where
}

function getOrderBy(sort: CatalogSort): Prisma.ProductOrderByWithRelationInput[] {
  switch (sort) {
    case "popularity":
      return [{ purchaseCount: "desc" }, { title: "asc" }]
    case "newest":
      return [{ createdAt: "desc" }, { title: "asc" }]
    default:
      return [{ title: "asc" }]
  }
}

const catalogInclude = {
  variants: true,
  partner: true,
} satisfies Prisma.ProductInclude

function minimumVariantPrice(product: {
  variants: { price: number | null }[]
}) {
  const prices = product.variants
    .map((variant) => variant.price)
    .filter((price): price is number => typeof price === "number")

  return prices.length ? Math.min(...prices) : Number.POSITIVE_INFINITY
}

async function getPriceSortedPage(
  where: Prisma.ProductWhereInput,
  sort: "price-low" | "price-high",
  skip: number
) {
  // Price lives on variants, so fetch only IDs and prices before loading the
  // requested page. This avoids loading complete product records into memory.
  const candidates = await prisma.product.findMany({
    where,
    select: {
      id: true,
      title: true,
      variants: { select: { price: true } },
    },
  })

  candidates.sort((left, right) => {
    const difference = minimumVariantPrice(left) - minimumVariantPrice(right)
    const priceOrder = sort === "price-low" ? difference : -difference
    return priceOrder || left.title.localeCompare(right.title)
  })

  const pageIds = candidates
    .slice(skip, skip + CATALOG_PAGE_SIZE)
    .map((product) => product.id)

  if (!pageIds.length) return []

  const products = await prisma.product.findMany({
    where: { id: { in: pageIds } },
    include: catalogInclude,
  })
  const order = new Map(pageIds.map((id, index) => [id, index]))
  return products.sort(
    (left, right) => (order.get(left.id) ?? 0) - (order.get(right.id) ?? 0)
  )
}

function serializeProducts(products: Product[]): Product[] {
  return products.map((product) => ({
    ...product,
    createdAt: new Date(product.createdAt).toISOString(),
    updatedAt: new Date(product.updatedAt).toISOString(),
    images: (product.images as { url: string; publicId: string }[]) || [],
    wishLists: product.wishLists ?? [],
    productHistory: product.productHistory ?? [],
    priceHistory: product.priceHistory ?? [],
    variants: (product.variants ?? []).map((variant) => ({
      ...variant,
      createdAt: variant.createdAt
        ? new Date(variant.createdAt).toISOString()
        : null,
      updatedAt: variant.updatedAt
        ? new Date(variant.updatedAt).toISOString()
        : null,
    })),
  }))
}

export async function getCatalogPage(query: CatalogQuery): Promise<CatalogPage> {
  const requestedPage = normalizePositiveInteger(query.page)
  const sort = normalizeSort(query.sort)
  const where = buildWhere(query)
  const requestedSkip = (requestedPage - 1) * CATALOG_PAGE_SIZE
  const fetchPage = (skip: number) =>
    sort === "price-low" || sort === "price-high"
      ? getPriceSortedPage(where, sort, skip)
      : prisma.product.findMany({
          where,
          orderBy: getOrderBy(sort),
          skip,
          take: CATALOG_PAGE_SIZE,
          include: catalogInclude,
        })

  const [total, requestedProducts] = await Promise.all([
    prisma.product.count({ where }),
    fetchPage(requestedSkip),
  ])
  const totalPages = Math.max(1, Math.ceil(total / CATALOG_PAGE_SIZE))
  const page = Math.min(requestedPage, totalPages)
  const skip = (page - 1) * CATALOG_PAGE_SIZE
  const databaseProducts =
    page === requestedPage ? requestedProducts : await fetchPage(skip)

  const taxedProducts = await TaxService.applyTaxToProducts(
    databaseProducts as unknown as Product[]
  )

  return {
    products: serializeProducts(taxedProducts),
    page,
    pageSize: CATALOG_PAGE_SIZE,
    total,
    totalPages,
    sort,
  }
}
