import { CheckoutSchema } from "@/schemas"
import { formResolver } from "@/lib/form-resolver"

export const checkoutResolver = formResolver(CheckoutSchema)
