# API Security Policy Matrix

This project now enforces API access control and rate limiting centrally in middleware, using `lib/api/route-policy.ts`.

## Access levels

- `public`: No session required.
- `authenticated`: Valid session required.
- `role`: Valid session with role match required.
- `internal`: `x-internal-api-key` required.
- `webhook`: webhook signature header required, with signature verification inside handler.

## Effective policy map

- `public` + strict: `/api/auth/*`, `/api/register`, `/api/auth/forgot-password`, `/api/auth/reset-password`
- `webhook` + relaxed: `/api/incoming-message`, `/api/webhooks/sms`, `/api/webhooks/whatsapp/conversations/incoming-message`
- `public` + medium (read-only catalog): `/api/products` (GET), `/api/products/popular` (GET), `/api/products/[slug]` (GET), `/api/products/[slug]/history` (GET), `/api/products/[slug]/price-history` (GET), `/api/popular-products` (GET), `/api/categories` (GET), `/api/categories/[categoryName]` (GET), `/api/cities` (GET), `/api/cities/[id]` (GET), `/api/pickup-options` (GET), `/api/pickup-locations` (GET), `/api/pickup-locations/[id]` (GET), `/api/charge` (GET)
- `internal` + strict: `/api/products/bulk-delete`, `/api/test-env`
- Supervisor only + strict: `/api/zoro/service-charge` and `/api/zoro/service-charge/[id]`. The public `/api/tax-rate` feed serves storefront pricing.
- Admin or supervisor: product GET requests with `view=inventory` return saved pre-tax prices. The product handlers enforce this role check.
- `role` + strict/medium: `/api/management/*`, `/api/sendSms`, `/api/send-order-email`, `/api/send-contact-email`, `/api/send-whatsapp`, `/api/sendWhatsapp`, `/api/send-whatsapp-message`, `/api/send-whatsapp-message-pickup-order`, `/api/whatsapp/*`
- `authenticated` + medium: `/api/orders*`, `/api/order-history*`, `/api/user*`, `/api/modify-user/[id]`, `/api/wishlist`
- `default` fallback: any `/api/*` route not listed is `authenticated` + medium.
