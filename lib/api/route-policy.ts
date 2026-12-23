export type ApiAccess = "public" | "authenticated" | "role" | "internal" | "webhook"
export type RateProfile = "strict" | "medium" | "relaxed"

export type ApiRoutePolicy = {
  pattern: RegExp
  methods?: Array<"GET" | "POST" | "PUT" | "PATCH" | "DELETE">
  access: ApiAccess
  roles?: string[]
  rateProfile: RateProfile
}

const METHOD_ALL: ApiRoutePolicy["methods"] = ["GET", "POST", "PUT", "PATCH", "DELETE"]

export const API_ROUTE_POLICIES: ApiRoutePolicy[] = [
  // Public auth flow
  { pattern: /^\/api\/auth\/forgot-password$/, methods: ["POST"], access: "public", rateProfile: "strict" },
  { pattern: /^\/api\/auth\/reset-password$/, methods: ["POST"], access: "public", rateProfile: "strict" },
  { pattern: /^\/api\/auth\/register$/, methods: ["POST"], access: "public", rateProfile: "strict" },
  { pattern: /^\/api\/auth\/verify-email$/, methods: ["POST"], access: "public", rateProfile: "strict" },
  { pattern: /^\/api\/register$/, methods: ["POST"], access: "public", rateProfile: "strict" },
  // Keep generic auth catch-all after specific auth routes.
  { pattern: /^\/api\/auth\/.*$/, methods: METHOD_ALL, access: "public", rateProfile: "strict" },

  // Public webhooks (signature-validated in handlers)
  { pattern: /^\/api\/incoming-message$/, methods: ["POST"], access: "webhook", rateProfile: "relaxed" },
  { pattern: /^\/api\/webhooks\/sms$/, methods: ["POST"], access: "webhook", rateProfile: "relaxed" },
  { pattern: /^\/api\/webhooks\/whatsapp\/conversations\/incoming-message$/, methods: ["POST"], access: "webhook", rateProfile: "relaxed" },

  // Read-only public catalog endpoints
  { pattern: /^\/api\/products$/, methods: ["GET"], access: "public", rateProfile: "medium" },
  { pattern: /^\/api\/products\/popular$/, methods: ["GET"], access: "public", rateProfile: "medium" },
  { pattern: /^\/api\/products\/search$/, methods: ["GET"], access: "public", rateProfile: "medium" },
  { pattern: /^\/api\/popular-products$/, methods: ["GET"], access: "public", rateProfile: "medium" },
  { pattern: /^\/api\/products\/[^/]+$/, methods: ["GET"], access: "public", rateProfile: "medium" },
  { pattern: /^\/api\/products\/[^/]+\/history$/, methods: ["GET"], access: "public", rateProfile: "medium" },
  { pattern: /^\/api\/products\/[^/]+\/price-history$/, methods: ["GET"], access: "public", rateProfile: "medium" },
  { pattern: /^\/api\/categories$/, methods: ["GET"], access: "public", rateProfile: "medium" },
  { pattern: /^\/api\/categories\/[^/]+$/, methods: ["GET"], access: "public", rateProfile: "medium" },
  { pattern: /^\/api\/cities$/, methods: ["GET"], access: "public", rateProfile: "medium" },
  { pattern: /^\/api\/cities\/[^/]+$/, methods: ["GET"], access: "public", rateProfile: "medium" },
  { pattern: /^\/api\/pickup-options$/, methods: ["GET"], access: "public", rateProfile: "medium" },
  { pattern: /^\/api\/pickup-locations$/, methods: ["GET"], access: "public", rateProfile: "medium" },
  { pattern: /^\/api\/pickup-locations\/[^/]+$/, methods: ["GET"], access: "public", rateProfile: "medium" },
  { pattern: /^\/api\/charge$/, methods: ["GET"], access: "public", rateProfile: "medium" },
  { pattern: /^\/api\/tax-rate$/, methods: ["GET"], access: "public", rateProfile: "medium" },

  // Internal-only endpoints
  { pattern: /^\/api\/products\/bulk-delete$/, methods: ["POST"], access: "internal", rateProfile: "strict" },
  { pattern: /^\/api\/test-env$/, methods: METHOD_ALL, access: "internal", rateProfile: "strict" },

  // Admin/supervisor endpoints
  { pattern: /^\/api\/admin\/customers\/[^/]+\/balance$/, methods: ["POST"], access: "role", roles: ["admin", "supervisor"], rateProfile: "strict" },
  { pattern: /^\/api\/admin\/.*$/, methods: METHOD_ALL, access: "role", roles: ["admin", "supervisor"], rateProfile: "medium" },
  { pattern: /^\/api\/zoro\/service-charge(?:\/[^/]+)?$/, methods: METHOD_ALL, access: "role", roles: ["supervisor"], rateProfile: "strict" },
  { pattern: /^\/api\/management\/staff$/, methods: METHOD_ALL, access: "role", roles: ["admin", "supervisor"], rateProfile: "medium" },
  { pattern: /^\/api\/management\/staff\/[^/]+$/, methods: METHOD_ALL, access: "role", roles: ["admin", "supervisor"], rateProfile: "medium" },
  { pattern: /^\/api\/management\/partners$/, methods: METHOD_ALL, access: "role", roles: ["admin", "supervisor"], rateProfile: "medium" },
  { pattern: /^\/api\/management\/partners\/[^/]+$/, methods: METHOD_ALL, access: "role", roles: ["admin", "supervisor"], rateProfile: "medium" },
  { pattern: /^\/api\/sendSms$/, methods: ["POST"], access: "role", roles: ["admin", "supervisor"], rateProfile: "strict" },
  { pattern: /^\/api\/send-order-email$/, methods: ["POST"], access: "role", roles: ["admin", "supervisor"], rateProfile: "strict" },
  { pattern: /^\/api\/send-contact-email$/, methods: ["POST"], access: "role", roles: ["admin", "supervisor"], rateProfile: "strict" },
  { pattern: /^\/api\/send-whatsapp$/, methods: ["POST"], access: "role", roles: ["admin", "supervisor"], rateProfile: "strict" },
  { pattern: /^\/api\/sendWhatsapp$/, methods: ["POST"], access: "role", roles: ["admin", "supervisor"], rateProfile: "strict" },
  { pattern: /^\/api\/send-whatsapp-message$/, methods: ["POST"], access: "role", roles: ["admin", "supervisor"], rateProfile: "strict" },
  { pattern: /^\/api\/send-whatsapp-message-pickup-order$/, methods: ["POST"], access: "role", roles: ["admin", "supervisor"], rateProfile: "strict" },
  { pattern: /^\/api\/whatsapp\/.*$/, methods: METHOD_ALL, access: "role", roles: ["admin", "supervisor"], rateProfile: "strict" },

  // Orders and user data
  { pattern: /^\/api\/orders$/, methods: ["POST"], access: "authenticated", rateProfile: "strict" },
  { pattern: /^\/api\/orders$/, methods: METHOD_ALL, access: "authenticated", rateProfile: "medium" },
  { pattern: /^\/api\/orders\/[^/]+$/, methods: METHOD_ALL, access: "authenticated", rateProfile: "medium" },
  { pattern: /^\/api\/orders\/[^/]+\/.*$/, methods: METHOD_ALL, access: "authenticated", rateProfile: "medium" },
  { pattern: /^\/api\/order-history$/, methods: METHOD_ALL, access: "authenticated", rateProfile: "medium" },
  { pattern: /^\/api\/order-history\/[^/]+$/, methods: METHOD_ALL, access: "authenticated", rateProfile: "medium" },
  { pattern: /^\/api\/account\/balance$/, methods: ["GET"], access: "authenticated", rateProfile: "relaxed" },
  { pattern: /^\/api\/user$/, methods: METHOD_ALL, access: "authenticated", rateProfile: "medium" },
  { pattern: /^\/api\/user\/[^/]+$/, methods: METHOD_ALL, access: "authenticated", rateProfile: "medium" },
  { pattern: /^\/api\/modify-user\/[^/]+$/, methods: METHOD_ALL, access: "authenticated", rateProfile: "medium" },
  { pattern: /^\/api\/wishlist$/, methods: METHOD_ALL, access: "authenticated", rateProfile: "medium" },
]

export const DEFAULT_API_POLICY: ApiRoutePolicy = {
  pattern: /^\/api\/.*$/,
  methods: METHOD_ALL,
  access: "authenticated",
  rateProfile: "medium",
}

export function resolveApiPolicy(pathname: string, method: string): ApiRoutePolicy {
  const upperMethod = method.toUpperCase() as ApiRoutePolicy["methods"][number]

  const matched = API_ROUTE_POLICIES.find((policy) => {
    if (!policy.pattern.test(pathname)) return false
    if (!policy.methods) return true
    return policy.methods.includes(upperMethod)
  })

  return matched ?? DEFAULT_API_POLICY
}
