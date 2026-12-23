import { z } from "zod"
import { AuthEmailSchema, CustomerNameSchema } from "./auth"

const phone = z.string().trim().max(22).regex(/^\+?[\d ()-]+$/, "Enter a valid phone number")
  .refine((value) => value.replace(/\D/g, "").length >= 7, "Enter a valid phone number")

export const RiderBodySchema = z.object({ fullName: CustomerNameSchema, phone })
export const StaffFormSchema = RiderBodySchema.extend({
  jobTitle: z.string().trim().min(1, "Enter a job title").max(100),
  role: z.string().trim().min(1, "Enter a role").max(50),
  email: AuthEmailSchema.or(z.literal("")).optional(),
  newOrderAlerts: z.boolean().optional(),
})
export const StaffBodySchema = StaffFormSchema.extend({
  email: StaffFormSchema.shape.email.nullable(),
})
export const PartnerBodySchema = z.object({
  brand: z.string().trim().min(1, "Enter a brand").max(120),
  owner: z.string().trim().max(120).nullable().optional(),
  phone,
})
