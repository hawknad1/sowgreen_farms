"use client"

import { useEffect, useState } from "react"
import VerifySignupForm from "@/components/forms/VerifySignupForm"

export default function VerifyEmailPage() {
  const [token, setToken] = useState<string | null>(null)

  useEffect(() => {
    setToken(new URLSearchParams(window.location.hash.slice(1)).get("token") ?? "")
  }, [])

  return (
    <main className="mx-auto my-12 max-w-md space-y-5 px-6">
      <h1 className="text-2xl font-semibold">Finish creating your account</h1>
      {token !== null && <VerifySignupForm legacyToken={token || undefined} />}
    </main>
  )
}
