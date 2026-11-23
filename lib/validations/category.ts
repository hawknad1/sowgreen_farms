import { z } from "zod"

const categoryFields = {
  categoryName: z.string().trim().min(2, "Category name is required").max(80),
  imageUrl: z.string().trim().url("Upload an image or enter a valid image URL"),
  link: z.string().trim().max(200).optional(),
  href: z.string().trim().max(200).nullable().optional(),
}

export const createCategorySchema = z.object(categoryFields)
export const updateCategorySchema = z.object({
  categoryName: categoryFields.categoryName.optional(),
  imageUrl: categoryFields.imageUrl.optional(),
  link: categoryFields.link,
  href: categoryFields.href,
}).refine((value) => Object.values(value).some((item) => item !== undefined), {
  message: "Provide at least one category change",
})

export function categoryLink(name: string) {
  return `/category?q=${encodeURIComponent(name)}`
}
