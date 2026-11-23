import prisma from "@/lib/prismadb"

export type ProductSearchResult = {
  id: string
  title: string
  slug: string | null
  categoryName: string
  imageUrl: string
}

function relevanceScore(product: ProductSearchResult, query: string) {
  const term = query.toLocaleLowerCase()
  const title = product.title.toLocaleLowerCase()
  const category = product.categoryName.toLocaleLowerCase()

  if (title === term) return 1_000
  if (title.startsWith(term)) return 700
  if (title.split(/\s+/).some((word) => word.startsWith(term))) return 500
  if (title.includes(term)) return 300
  if (category.startsWith(term)) return 150
  if (category.includes(term)) return 100
  return 0
}

export async function searchProducts(
  rawQuery: string,
  requestedLimit = 8
): Promise<ProductSearchResult[]> {
  const query = rawQuery.trim().slice(0, 80)
  if (query.length < 2) return []

  const limit = Math.min(Math.max(requestedLimit, 1), 40)
  const candidates = await prisma.product.findMany({
    where: {
      OR: [
        { title: { contains: query, mode: "insensitive" } },
        { categoryName: { contains: query, mode: "insensitive" } },
        { description: { contains: query, mode: "insensitive" } },
      ],
    },
    select: {
      id: true,
      title: true,
      slug: true,
      categoryName: true,
      imageUrl: true,
      images: true,
    },
    orderBy: { purchaseCount: "desc" },
    take: Math.min(limit * 3, 60),
  })

  return candidates
    .map((product) => {
      const images = Array.isArray(product.images)
        ? (product.images as Array<{ url?: unknown }>)
        : []
      const firstImage = images.find(
        (image) => typeof image?.url === "string" && image.url.length > 0
      )?.url

      return {
        id: product.id,
        title: product.title,
        slug: product.slug,
        categoryName: product.categoryName,
        imageUrl:
          typeof firstImage === "string" ? firstImage : product.imageUrl,
      }
    })
    .sort(
      (left, right) =>
        relevanceScore(right, query) - relevanceScore(left, query) ||
        left.title.localeCompare(right.title)
    )
    .slice(0, limit)
}
