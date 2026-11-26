import { toNestErrors } from "@hookform/resolvers"
import type { FieldError, Resolver } from "react-hook-form"
import type { z } from "zod"
import { CheckoutSchema } from "@/schemas"

type CheckoutValues = z.infer<typeof CheckoutSchema>

export const checkoutResolver: Resolver<CheckoutValues> = (values, _context, options) => {
  const result = CheckoutSchema.safeParse(values)
  if (result.success) return { values: result.data, errors: {} }

  // The installed Zod adapter expects the Zod 3 error shape. Use the
  // Zod 4 issues directly and show the first message for each field.
  const errors: Record<string, FieldError> = {}
  for (const issue of result.error.issues) {
    const field = issue.path.join(".") || "root"
    errors[field] ??= { type: issue.code, message: issue.message }
  }
  return { values: {}, errors: toNestErrors(errors, options) }
}
