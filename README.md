This is a [Next.js](https://nextjs.org/) project bootstrapped with [`create-next-app`](https://github.com/vercel/next.js/tree/canary/packages/create-next-app).

## Security and Rate Limiting Docs

- API policy matrix: `docs/api-security-policy.md`
- Upstash Redis setup for distributed rate limits: `docs/upstash-setup.md`
- MongoDB connection and DNS fallback: `docs/mongodb-connection.md`

## Production checks

Run the local regression and security gates with:

```bash
npm run check
npm run build
```

The GitHub Actions workflow runs tests, TypeScript validation, a production
dependency audit (failing on critical findings), and a full Next.js build.
Configure `DATABASE_URL`, `AUTH_SECRET` (or `NEXTAUTH_SECRET`), and any provider
credentials needed during static generation as repository Actions secrets.

For Paystack payments, configure matching test keys
(`PAYSTACK_PUBLIC_TEST_KEY` and `PAYSTACK_SECRET_TEST_KEY`) for development and
matching live keys (`PAYSTACK_PUBLIC_LIVE_KEY` and `PAYSTACK_SECRET_LIVE_KEY`)
for production. `NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY` and `PAYSTACK_SECRET_KEY` can
be used as explicit deployment overrides. Secret keys remain server-only;
never expose one with a `NEXT_PUBLIC_` prefix. Successful browser callbacks are
treated only as a signal—the API verifies every payment with Paystack before
updating an order.

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/basic-features/font-optimization) to automatically optimize and load Inter, a custom Google Font.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js/) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/deployment) for more details.
