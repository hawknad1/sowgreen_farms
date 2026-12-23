import type { ReactNode } from "react"
import Image from "next/image"
import Link from "next/link"
import { GoogleAuth } from "@/components/social-auths/GoogleAuth"

export const authInput = "m-0 h-11 min-w-0 rounded-lg border-[#ced9d0] bg-white text-base focus-visible:border-[#377450] focus-visible:ring-2 focus-visible:ring-[#377450]/15 focus-visible:ring-offset-0"
export const authSubmit = "h-11 w-full rounded-lg text-base text-white focus-visible:ring-2 focus-visible:ring-[#286245] focus-visible:ring-offset-2"

export function AuthPage({ children }: { children: ReactNode }) {
  return (
    <main className="grid min-h-dvh place-items-center bg-white sm:bg-[#f4f7f2] sm:py-6">
      <section className="w-full min-w-0 max-w-[500px] bg-white px-6 py-5 sm:rounded-2xl sm:border sm:border-[#e0e8df] sm:px-9 sm:py-7 sm:shadow-[0_6px_30px_rgba(30,65,43,0.04)]">
        {children}
      </section>
    </main>
  )
}

export function AuthPanel({ mode, children }: {
  mode: "sign-in" | "sign-up" | "complete"
  children: ReactNode
}) {
  const signingIn = mode === "sign-in"
  return (
    <div className="min-w-0 text-[#20392c]">
      <Link href="/" aria-label="Sowgreen home" className="mx-auto block w-24 rounded focus-visible:ring-2 focus-visible:ring-[#286245]">
        <Image src="/images/logo.png" alt="Sowgreen" width={96} height={55} priority />
      </Link>
      {mode !== "complete" && (
        <h1 className="mb-4 mt-1 text-center text-[26px] font-bold leading-tight tracking-tight">
          {signingIn ? "Sign in to your account" : "Create your account"}
        </h1>
      )}
      {children}
      {mode !== "complete" && (
        <>
          <div className="my-3 flex items-center gap-3 text-sm text-[#66766b] before:h-px before:flex-1 before:bg-[#e2e8e2] after:h-px after:flex-1 after:bg-[#e2e8e2]">
            or
          </div>
          <GoogleAuth />
          <p className="mt-4 text-center text-sm text-[#596a60]">
            {signingIn ? "New to Sowgreen?" : "Already have an account?"}{" "}
            <Link className="font-bold text-[#184532] underline-offset-4 hover:underline" href={signingIn ? "/sign-up" : "/sign-in"}>
              {signingIn ? "Create an account" : "Sign in"}
            </Link>
          </p>
        </>
      )}
    </div>
  )
}
