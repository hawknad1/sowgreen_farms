"use client"

import { useState } from "react"
import { AuthPanel, authInput, authSubmit } from "./AuthPanel"
import Link from "next/link"
import { SignupEmailSchema } from "@/lib/validations/auth"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { FormError } from "../form-error"
import { FormSuccess } from "../form-success"
import VerifySignupForm from "./VerifySignupForm"

export default function SignUpForm() {
  const [result, setResult] = useState("")
  return (
    <AuthPanel mode={result ? "complete" : "sign-up"}>
      {result ? (
        <div role="status" className="mt-3 space-y-5 text-center">
          <p>{result}</p>
          <Button asChild variant="sowgreen" className="h-11 w-full rounded-lg text-white">
            <Link href="/sign-in">Sign in</Link>
          </Button>
        </div>
      ) : process.env.NEXT_PUBLIC_SIGNUP_EMAIL_VERIFICATION === "true" ? (
        <EmailCodeSignup onComplete={setResult} />
      ) : (
        <VerifySignupForm direct onComplete={setResult} />
      )}
    </AuthPanel>
  )
}

function EmailCodeSignup({ onComplete }: { onComplete: (message: string) => void }) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [message, setMessage] = useState("")
  const [email, setEmail] = useState("")
  const [verifying, setVerifying] = useState(false)

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError("")
    setMessage("")
    const parsed = SignupEmailSchema.safeParse({ email: new FormData(event.currentTarget).get("email") })
    if (!parsed.success) {
      setError(parsed.error.issues[0].message)
      return
    }
    setLoading(true)
    try {
      const response = await fetch("/api/auth/register", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(parsed.data),
      })
      const data = await response.json()
      if (!response.ok) setError(data.error || "Could not send the signup code")
      else {
        setEmail(parsed.data.email)
        setMessage(data.message)
        setVerifying(true)
      }
    } catch {
      setError("Could not send the signup code. Please try again.")
    } finally {
      setLoading(false)
    }
  }

  if (verifying) return (
    <div className="space-y-4">
      <FormSuccess message={message} />
      <VerifySignupForm email={email} onRestart={() => setVerifying(false)} onComplete={onComplete} />
    </div>
  )

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div className="space-y-2">
        <Label htmlFor="signup-email">Email</Label>
        <Input className={authInput} id="signup-email" name="email" type="email" autoComplete="email" required maxLength={254} disabled={loading} defaultValue={email} />
      </div>
      <p className="text-sm text-muted-foreground">We’ll email you a six-digit code to verify your address. You can request another code after five minutes.</p>
      <FormError message={error} />
      <Button type="submit" variant="sowgreen" className={authSubmit} disabled={loading}>{loading ? "Sending…" : "Send signup code"}</Button>
    </form>
  )
}
