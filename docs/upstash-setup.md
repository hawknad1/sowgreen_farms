# Upstash Setup (Redis Rate Limiting)

Use this guide to enable distributed rate limiting in this project.

## 1) Create an Upstash Redis database

1. Go to [Upstash Console](https://console.upstash.com/).
2. Create a new **Redis** database.
3. Open the database details page and copy:
   - `UPSTASH_REDIS_REST_URL`
   - `UPSTASH_REDIS_REST_TOKEN`

## 2) Add environment variables

In `.env` (local) add:

```env
UPSTASH_REDIS_REST_URL="https://<your-upstash-endpoint>"
UPSTASH_REDIS_REST_TOKEN="<your-upstash-rest-token>"
```

For production (Vercel/host), add the same two env vars in project settings.

## 3) Install dependencies (already added in this repo)

The project uses:

- `@upstash/ratelimit`
- `@upstash/redis`

## 4) Where it is configured

- Rate limit client and profiles: `lib/api/rate-limit.ts`
- Route policies and strict/medium/relaxed mapping: `lib/api/route-policy.ts`
- Response helpers for 429: `lib/api/guard.ts`

Default profiles:

- `strict`: `20 requests / minute`
- `medium`: `80 requests / minute`
- `relaxed`: `180 requests / minute`

## 5) Verify it works

1. Start app: `npm run dev`
2. Hit a strict endpoint repeatedly (example: `/api/auth/forgot-password`).
3. Confirm responses eventually return `429` with `Retry-After` header.

## 6) Important behavior

- If Upstash env vars are missing, limiter currently **fails open** (requests are allowed).
- This is intentional to avoid downtime from config issues, but in production you should always set both env vars.

## 7) Troubleshooting

- **No rate limiting happening**: check env var names/values and restart server.
- **401/403 confusion**: auth/role/internal checks run before or alongside limiter depending on route handling.
- **Too many false positives**: adjust profile thresholds in `lib/api/rate-limit.ts`.
