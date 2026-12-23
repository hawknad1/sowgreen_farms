"use client"

import { useState } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { FormSuccess } from "@/components/form-success"
import { DirectSignupSchema, MIN_NEW_PASSWORD_LENGTH, SignupCodeDetailsSchema, SignupLinkDetailsSchema } from "@/lib/validations/auth"

import { authInput, authSubmit } from "./AuthPanel"

const group = "grid min-w-0 gap-1.5"

export default function VerifySignupForm({ email, legacyToken, onRestart, direct = false, onComplete }: {
  onComplete?: (message: string) => void
  direct?: boolean
  email?: string
  legacyToken?: string
  onRestart?: () => void
}) {
  const [visible, setVisible] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [message, setMessage] = useState("")

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError("")
    const fields = new FormData(event.currentTarget)
    const details = { name: fields.get("name"), password: fields.get("password") }
    const parsed = direct
      ? DirectSignupSchema.safeParse({ ...details, email: fields.get("email"), website: fields.get("website") })
      : legacyToken
      ? SignupLinkDetailsSchema.safeParse({ ...details, token: legacyToken })
      : SignupCodeDetailsSchema.safeParse({ ...details, email: email ?? fields.get("email"), code: fields.get("code") })
    if (!parsed.success) {
      setError(parsed.error.issues[0].message)
      return
    }

    if (direct && details.password !== fields.get("confirmPassword")) {
      setError("Passwords do not match")
      return
    }
    setLoading(true)
    try {
      const response = await fetch(direct ? "/api/auth/register" : "/api/auth/verify-email", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(parsed.data),
      })
      const data = await response.json()
      if (!response.ok) setError(data.error || "Could not create your account")
      else if (onComplete) onComplete(data.message)
      else setMessage(data.message)
    } catch {
      setError("Could not create your account. Please try again.")
    } finally {
      setLoading(false)
    }
  }

  if (message) return (
    <div className="space-y-4">
      <FormSuccess message={message} />
      <Button asChild><Link href="/sign-in">Sign in</Link></Button>
    </div>
  )

  return (
    <form method="post" onSubmit={submit} className="grid min-w-0 gap-3" aria-busy={loading}>
      {email && <p className="break-words text-sm text-muted-foreground">Enter the code for <strong>{email}</strong>. It expires after 10 minutes.</p>}
      {!legacyToken && !direct && (
        <div className={group}>
          <Label htmlFor="signup-code">Verification code</Label>
          <Input className={authInput} id="signup-code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required disabled={loading} />
        </div>
      )}
      <div className={group}>
        <Label htmlFor="signup-name">Full name</Label>
        <Input className={authInput} id="signup-name" name="name" autoComplete="name" required maxLength={100} disabled={loading} />
      </div>
      {!legacyToken && !email && (
        <div className={group}>
          <Label htmlFor="verification-email">Email address</Label>
          <Input className={authInput} id="verification-email" name="email" type="email" autoComplete="email" required maxLength={254} disabled={loading} />
        </div>
      )}
      <div>
        <div className={direct ? "grid gap-3 min-[500px]:grid-cols-2" : undefined}>
          <div className={group}>
            <Label htmlFor="signup-password">Password</Label>
            <Input className={authInput} id="signup-password" name="password" type={visible ? "text" : "password"}
              aria-describedby="password-hint" autoComplete="new-password" required minLength={MIN_NEW_PASSWORD_LENGTH} disabled={loading} />
          </div>
          {direct && (
            <div className={group}>
              <input hidden name="website" tabIndex={-1} autoComplete="off" />
              <Label htmlFor="signup-confirm">Confirm password</Label>
              <Input className={authInput} id="signup-confirm" name="confirmPassword" type={visible ? "text" : "password"}
                autoComplete="new-password" required disabled={loading} />
            </div>
          )}
        </div>
        <div className="mt-1 flex flex-wrap items-center justify-between gap-x-2 text-sm">
          <p id="password-hint" className="text-[#596a60]">At least {MIN_NEW_PASSWORD_LENGTH} characters</p>
          <button type="button" className="py-1 text-[#184532] underline-offset-4 hover:underline"
            onClick={() => setVisible(!visible)}>
            {visible ? "Hide" : "Show"} {direct ? "passwords" : "password"}
          </button>
        </div>
      </div>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <Button type="submit" variant="sowgreen" className={authSubmit} disabled={loading}>
        {loading ? "Creating account…" : "Create account"}
      </Button>
      {onRestart && (
        <button type="button" onClick={onRestart} disabled={loading} className="text-sm underline">Change email or request another code</button>
      )}
      {!onComplete && <Link className="text-sm underline" href="/sign-up">Back to signup</Link>}
    </form>
  )
}
