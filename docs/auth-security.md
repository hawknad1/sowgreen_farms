# Sowgreen account protection

Password signup defaults to direct registration. It sends no email and saves
`emailVerified` as null. Anyone can enter an unclaimed address, so treat it
as unverified. Existing accounts are never overwritten. Direct signup allows
three attempts per mailbox per hour and five per known IP per 15 minutes.

To resume email verification, set `NEXT_PUBLIC_SIGNUP_EMAIL_VERIFICATION=true`
and rebuild and redeploy the app. This applies to new signups only.
In this mode password accounts start with a six-digit email code. The recipient enters
the code before the app can create the account. Codes expire after 10 minutes,
allow five verification attempts per email in 10 minutes, and are consumed on
successful signup. The application stores a keyed digest of each code.
Signup and password-reset emails have a five-minute cooldown per address.
Previously issued signup and reset links remain valid until their original
expiry. New reset links expire after 30 minutes and are stored as hashes.
A successful password reset invalidates older sessions on all devices.

## Deployment

- Use the existing `AUTH_SECRET` or `NEXTAUTH_SECRET`. For password resets and
  code-based signup, configure the production HTTPS `NEXT_PUBLIC_BASE_URL`
  and a working `RESEND_API_KEY`. Set `AUTH_EMAIL_FROM`
  to a verified sender if the existing `tech@zoroastique.com` sender is unsuitable.
- Generate the Prisma client from the checked-in schema. The optional
  `User.passwordChangedAt` field requires no backfill in MongoDB.
- MongoDB backs the shared authentication counters. Its application user needs
  read and write access and permission to create the TTL indexes for
  `AuthRateLimit`, `VerificationToken`, and `PasswordResetToken`. The application
  creates the counter index on first use and each token index when it first
  issues that type of token. Token cleanup index failures are logged separately.
  Authentication writes return a temporary error if the shared counter is unavailable.
- On Vercel the auth limiter uses the platform's client IP header. On other
  production hosts, enable `TRUST_PROXY_IP=1` only if the reverse proxy strips
  incoming forwarded-IP headers and sets its own `X-Forwarded-For` header.
- Set `UPSTASH_REDIS_REST_TOKEN` to a server-side token with write and Lua script
  permissions to restore the Redis limiter for general traffic. Signed-in API
  traffic uses shared MongoDB limits during a Redis outage. The public catalog
  retains the bounded local fallback.

In staging, complete a code-based signup and a password reset, then confirm
that a second browser signed in before the reset must sign in again. When
Resend accepts a message, the app logs its message ID. If delivery is delayed,
use the ID to look up the delivery status in Resend. Provider error codes
are logged without addresses, links, or codes.
