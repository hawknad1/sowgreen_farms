import { toNestErrors } from "@hookform/resolvers"
import type { FieldError, FieldValues, Resolver } from "react-hook-form"
import type { z } from "zod"

export function formResolver<T extends FieldValues>(schema: z.ZodType<T>): Resolver<T> {
  return (values, _context, options) => {
    const parsed = schema.safeParse(values)
    if (parsed.success) return { values: parsed.data, errors: {} }

    const errors: Record<string, FieldError> = {}
    for (const issue of parsed.error.issues) {
      const field = issue.path.join(".") || "root"
      errors[field] ??= { type: issue.code, message: issue.message }
    }
    return { values: {}, errors: toNestErrors(errors, options) }
  }
}
