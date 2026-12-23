import { NextRequest, NextResponse } from "next/server"
import { LOGIN, ROOT } from "./lib/routes"
import { getMiddlewareSession } from "@/lib/middleware-session"
import { resolveApiPolicy } from "@/lib/api/route-policy"
import { enforceRateLimit } from "@/lib/api/rate-limit"
import { authClientIdentity, enforceAuthLimit, isAuthMutation } from "@/lib/api/auth-rate-limit"

function rateLimitError(req: NextRequest, status: 429 | 503, error: string) {
  if (req.headers.get("x-auth-return-redirect") === "1" && /^\/api\/auth\/callback\/credentials\/?$/.test(req.nextUrl.pathname)) {
    const signIn = new URL(LOGIN, req.url)
    signIn.searchParams.set("error", "CredentialsSignin")
    signIn.searchParams.set("code", status === 429 ? "try_again_later" : "temporarily_unavailable")
    return NextResponse.json({ error, url: signIn.href }, { status })
  }
  return NextResponse.json({ error }, { status })
}

export default async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl

  if (pathname.startsWith("/api/")) {
    const policy = resolveApiPolicy(pathname, req.method)
    let apiSession: Awaited<ReturnType<typeof getMiddlewareSession>> = null

    if (policy.access === "authenticated" || policy.access === "role") {
      try {
        apiSession = await getMiddlewareSession(req)
      } catch {
        return NextResponse.json({ error: "Please try again shortly" }, { status: 503 })
      }
      if (!apiSession?.user) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
      }
    }

    if (
      policy.access === "role" &&
      !policy.roles?.includes(apiSession?.user?.role ?? "user")
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    if (policy.access === "internal") {
      const configuredKey = process.env.INTERNAL_API_KEY
      const suppliedKey = req.headers.get("x-internal-api-key")
      if (!configuredKey || suppliedKey !== configuredKey) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 })
      }
    }

    let rateLimit
    try {
      rateLimit = isAuthMutation(pathname, req.method)
        ? await enforceAuthLimit(pathname.replace(/\/$/, ""), authClientIdentity(req), 20, 60_000)
        : await enforceRateLimit({
          req, pathname, method: req.method, profile: policy.rateProfile, session: apiSession,
          sharedFallback: apiSession
            ? (identity, limit, durationMs) => enforceAuthLimit("protected-api", identity, limit, durationMs)
            : undefined,
        })
    } catch {
      console.warn("Shared API rate limiter unavailable")
      return rateLimitError(req, 503, "Please try again shortly")
    }
    if (!rateLimit.success) {
      const retryAfter = rateLimit.reset
        ? Math.max(1, Math.ceil((rateLimit.reset - Date.now()) / 1000))
        : 60
      const response = rateLimitError(req, 429, "Too many requests")
      response.headers.set("Retry-After", String(retryAfter))
      return response
    }

    const response = NextResponse.next()
    if (rateLimit.limit !== undefined) {
      response.headers.set("X-RateLimit-Limit", String(rateLimit.limit))
      response.headers.set("X-RateLimit-Remaining", String(rateLimit.remaining ?? 0))
    }
    return response
  }

  const adminRoute = pathname.startsWith("/admin")
  const checkoutRoute = pathname.startsWith("/checkout")
  const accountRoute = pathname.startsWith("/account")
  const authPage = pathname.startsWith("/sign-in") || pathname.startsWith("/sign-up")
  const dashboard = pathname === "/dashboard" || pathname === "/dashboard/"
  if (!adminRoute && !checkoutRoute && !accountRoute && !authPage && !dashboard && pathname !== ROOT) {
    return NextResponse.next()
  }

  let session: Awaited<ReturnType<typeof getMiddlewareSession>>

  try {
    session = await getMiddlewareSession(req)
  } catch (error) {
    console.error("Error fetching session:", error)
    return NextResponse.redirect(new URL(LOGIN, req.url))
  }

  const isAuthenticate = !!session?.user // Check if the session has a user
  const userRole = session?.user?.role // Extract user role from session

  const isAdminOrSupervisor = userRole === "admin" || userRole === "supervisor"

  // Legacy/wrong URL from older clients — dashboard lives under /admin/dashboard
  if (dashboard) {
    if (!isAuthenticate) {
      return NextResponse.redirect(new URL(LOGIN, req.url))
    }
    if (isAdminOrSupervisor) {
      return NextResponse.redirect(new URL("/admin/dashboard", req.url))
    }
    return NextResponse.redirect(new URL(ROOT, req.url))
  }

  // Staff: send from home to admin dashboard once per hour (cookie avoids loops)
  if (
    isAuthenticate &&
    isAdminOrSupervisor &&
    pathname === ROOT &&
    !req.cookies.get("adminRedirected")
  ) {
    // Set a cookie to prevent multiple redirects when they want to manually access the root
    const response = NextResponse.redirect(new URL("/admin/dashboard", req.url))
    response.cookies.set("adminRedirected", "true", {
      path: "/",
      maxAge: 60 * 60,
    }) // 1 hour
    return response
  }

  // If the user is authenticated but a regular user, redirect from admin routes
  if (isAuthenticate && userRole === "user" && adminRoute) {
    return NextResponse.redirect(new URL(ROOT, req.url))
  }

  // Redirect unauthenticated users trying to access protected routes
  if (!isAuthenticate && (checkoutRoute || accountRoute)) {
    return NextResponse.redirect(new URL(LOGIN, req.url))
  }

  // Redirect non-admin users trying to access admin routes
  // if (adminRoute && (!isAuthenticate || userRole !== "admin")) {
  //   return NextResponse.redirect(new URL(ROOT, req.url))
  // }

  // Redirect non-admin/supervisor users trying to access admin routes
  if (adminRoute && (!isAuthenticate || !isAdminOrSupervisor)) {
    return NextResponse.redirect(new URL(ROOT, req.url))
  }

  // Redirect logged-in users away from auth pages
  if (
    isAuthenticate &&
    authPage
  ) {
    return NextResponse.redirect(new URL("/", req.url)) // Or ROOT
  }

  // Allow the request to proceed for admins and regular users at root
  return NextResponse.next()
}

// Apply middleware only to specific routes

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
}
