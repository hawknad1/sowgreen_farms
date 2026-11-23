import { z } from "zod"

const optionalLocation = z
  .string()
  .trim()
  .max(80)
  .optional()
  .transform((value) => value || undefined)

export const taxRateSchema = z.object({
  rate: z.number().finite().min(0, "Tax rate cannot be negative").max(1, "Tax rate cannot exceed 100%"),
  country: optionalLocation,
  region: optionalLocation,
  isActive: z.boolean(),
})
