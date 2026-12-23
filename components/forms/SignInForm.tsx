"use client"

import { formResolver } from "@/lib/form-resolver"
import { useForm } from "react-hook-form"
import { z } from "zod"
import { Suspense, useState } from "react"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { AuthPanel, authInput, authSubmit } from "./AuthPanel"
import { Input } from "@/components/ui/input"
import { LoginSchema } from "@/schemas"
import { signIn } from "next-auth/react"
import { useRouter, useSearchParams } from "next/navigation"
import Link from "next/link"

function SignInForm() {
  const [showPassword, setShowPassword] = useState(false)
  const router = useRouter()
  const authError = useSearchParams().get("error")
  const [loading, setLoading] = useState(false)
  const [formError, setFormError] = useState<string | null>(
    authError === "OAuthAccountNotLinked"
      ? "Use the sign-in method you originally used for this account."
      : authError ? "Sign-in could not be completed. Please try again." : null,
  )
  const [formSuccess, setFormSuccess] = useState<string | null>(null)

  const { register, handleSubmit, formState: { errors } } = useForm<z.infer<typeof LoginSchema>>({
    resolver: formResolver(LoginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  })

  async function onSubmit(values: z.infer<typeof LoginSchema>) {
    setLoading(true)
    setFormError(null)
    setFormSuccess(null)

    try {
      const signInData = await signIn("credentials", {
        email: values.email,
        password: values.password,
        redirect: false,
      })

      if (!signInData?.ok || signInData.error) {
        setFormError(signInData?.code === "try_again_later" || signInData?.status === 429
          ? "Too many sign-in attempts. Wait a few minutes and try again."
          : signInData?.code === "temporarily_unavailable" || !signInData || signInData.status >= 500 || signInData.error !== "CredentialsSignin"
            ? "Sign-in is temporarily unavailable. Please try again shortly."
            : "Incorrect email or password")
      } else {
        setFormSuccess("Successfully signed in!")
        router.push("/")
      }
    } catch {
      setFormError("An unexpected error occurred. Please try again.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <form method="post" noValidate onSubmit={handleSubmit(onSubmit)} className="grid min-w-0 gap-3" aria-busy={loading}>
      <div className="grid min-w-0 gap-1.5">
        <Label htmlFor="signin-email">Email address</Label>
        <Input
          {...register("email")}
          id="signin-email"
          className={authInput}
          type="email"
          autoComplete="username"
          required
          disabled={loading}
          aria-invalid={!!errors.email}
          aria-describedby={errors.email ? "signin-email-error" : undefined}
        />
        {errors.email && <p id="signin-email-error" role="alert" className="text-sm text-red-700">{errors.email.message}</p>}
      </div>
      <div className="grid min-w-0 gap-1.5">
        <Label htmlFor="signin-password">Password</Label>
        <Input
          {...register("password")}
          id="signin-password"
          className={authInput}
          type={showPassword ? "text" : "password"}
          autoComplete="current-password"
          required
          disabled={loading}
          aria-invalid={!!errors.password}
          aria-describedby={errors.password ? "signin-password-error" : undefined}
        />
        {errors.password && <p id="signin-password-error" role="alert" className="text-sm text-red-700">{errors.password.message}</p>}
        <div className="flex flex-wrap items-center justify-between gap-x-2 text-sm text-[#184532]">
          <Link className="py-1 underline-offset-4 hover:underline" href="/forgot-password">Forgot password?</Link>
          <button type="button" className="py-1 underline-offset-4 hover:underline"
            aria-controls="signin-password" onClick={() => setShowPassword(!showPassword)}>
            {showPassword ? "Hide" : "Show"} password
          </button>
        </div>
      </div>
      {formError && <p role="alert" className="text-sm text-red-700">{formError}</p>}
      {formSuccess && <p role="status" className="text-sm">{formSuccess}</p>}
      <Button type="submit" variant="sowgreen" className={authSubmit} disabled={loading || !!formSuccess}>
        {loading ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  )
}

export default function SignIn() {
  return (
    <AuthPanel mode="sign-in">
      <Suspense fallback={<div className="h-56 animate-pulse rounded bg-neutral-100" />}>
        <SignInForm />
      </Suspense>
    </AuthPanel>
  )
}
