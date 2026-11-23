import { unstable_cache } from "next/cache"
import prisma from "@/lib/prismadb"
import { TaxService } from "@/lib/serviceCharge"
import type { Product } from "@/types"
import { PRODUCT_COLLECTION_CATEGORIES } from "@/lib/product-collections"

export const getPopularProducts = unstable_cache(
  async () => {
    const products = await prisma.product.findMany({
      include: { variants: true, partner: true },
      orderBy: { purchaseCount: "desc" },
      take: 10,
    })
    return TaxService.applyTaxToProducts(products as unknown as Product[])
  },
  ["homepage-popular-products"],
  { revalidate: 300, tags: ["products", "tax-rate"] }
)

export const getFreshProduceProducts = unstable_cache(
  async () => {
    const products = await prisma.product.findMany({
      where: {
        categoryName: { in: [...PRODUCT_COLLECTION_CATEGORIES.fresh] },
      },
      include: { variants: true, partner: true },
      orderBy: [{ purchaseCount: "desc" }, { title: "asc" }],
      take: 10,
    })
    return TaxService.applyTaxToProducts(products as unknown as Product[])
  },
  ["homepage-fresh-produce-products"],
  { revalidate: 300, tags: ["products", "tax-rate"] }
)

export const getPantryProducts = unstable_cache(
  async () => {
    const products = await prisma.product.findMany({
      where: {
        categoryName: {
          in: [...PRODUCT_COLLECTION_CATEGORIES.pantry],
        },
      },
      include: { variants: true, partner: true },
      orderBy: [{ purchaseCount: "desc" }, { title: "asc" }],
      take: 10,
    })
    return TaxService.applyTaxToProducts(products as unknown as Product[])
  },
  ["homepage-pantry-products"],
  { revalidate: 300, tags: ["products", "tax-rate"] }
)

export const getCategories = unstable_cache(
  () =>
    prisma.category.findMany({
      select: {
        id: true,
        categoryName: true,
        imageUrl: true,
        link: true,
        href: true,
      },
      orderBy: { categoryName: "asc" },
    }),
  ["homepage-categories"],
  { revalidate: 900, tags: ["categories"] }
)
