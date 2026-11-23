export const PRODUCT_COLLECTION_CATEGORIES = {
  fresh: ["Fruits", "Vegetables", "Spicies & Herbs"],
  pantry: ["Beverages", "Nuts", "Fat & Oils", "Preservatives"],
} as const

export type ProductCollection = keyof typeof PRODUCT_COLLECTION_CATEGORIES

export function getProductCollectionCategories(
  collection?: string | null
): readonly string[] | undefined {
  if (!collection || !(collection in PRODUCT_COLLECTION_CATEGORIES)) {
    return undefined
  }

  return PRODUCT_COLLECTION_CATEGORIES[collection as ProductCollection]
}
