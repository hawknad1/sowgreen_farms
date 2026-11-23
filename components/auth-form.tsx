"use client"

import { getSession, signIn } from "next-auth/react"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { FieldValues, SubmitHandler, useForm } from "react-hook-form"
import { toast } from "react-hot-toast"
import { FcGoogle } from "react-icons/fc"
import { ROOT } from "@/lib/routes"

function staffDashboardPath(role: string | undefined) {
  return role === "admin" || role === "supervisor"
    ? "/admin/dashboard"
    : ROOT
}

type Variant = "sign-in" | "sign-up"

interface AuthFormProps {
  type: Variant
}

export function AuthForm({ type }: AuthFormProps) {
  const [isLoading, setIsLoading] = useState(false)
  const router = useRouter()

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FieldValues>({
    defaultValues: {
      email: "",
      password: "",
    },
  })

  const onSubmit: SubmitHandler<FieldValues> = (data) => {
    setIsLoading(true)

    if (type === "sign-in") {
      signIn("credentials", {
        ...data,
        redirect: false,
      })
        .then(async (callback) => {
          if (callback?.error) {
            toast.error("Invalid credentials")
          }

          if (callback?.ok && !callback?.error) {
            toast.success("Logged in!")
            router.refresh()
            const session = await getSession()
            router.push(staffDashboardPath(session?.user?.role as string | undefined))
          }
        })
        .finally(() => setIsLoading(false))
    }

    if (type === "sign-up") {
      fetch("/api/auth/signup", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
      })
        .then((res) => {
          if (res.ok) {
            toast.success("Account created!")
            signIn("credentials", {
              ...data,
              redirect: false,
            }).then(async (callback) => {
              if (callback?.ok) {
                router.refresh()
                const session = await getSession()
                router.push(
                  staffDashboardPath(session?.user?.role as string | undefined)
                )
              }
            })
          } else {
            res.json().then((error) => {
              toast.error(error.message || "Something went wrong")
            })
          }
        })
        .finally(() => setIsLoading(false))
    }
  }

  const socialAction = (action: string) => {
    setIsLoading(true)

    signIn(action, { redirect: false })
      .then(async (callback) => {
        if (callback?.error) {
          toast.error("Invalid credentials")
        }

        if (callback?.ok && !callback?.error) {
          toast.success("Logged in!")
          router.refresh()
          const session = await getSession()
          router.push(staffDashboardPath(session?.user?.role as string | undefined))
        }
      })
      .finally(() => setIsLoading(false))
  }

  return (
    <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
      <div className="bg-white px-4 py-8 shadow sm:rounded-lg sm:px-10">
        <form className="space-y-6" onSubmit={handleSubmit(onSubmit)}>
          <div>
            <label
              htmlFor="email"
              className="block text-sm font-medium text-gray-700"
            >
              Email address
            </label>
            <div className="mt-1">
              <input
                id="email"
                type="email"
                autoComplete="email"
                disabled={isLoading}
                {...register("email", { required: "Email is required" })}
                className={`w-full rounded-md border px-3 py-2 ${
                  errors.email ? "border-red-500" : "border-gray-300"
                }`}
              />
              {errors.email && (
                <p className="mt-1 text-sm text-red-600">
                  {errors.email.message as string}
                </p>
              )}
            </div>
          </div>

          <div>
            <label
              htmlFor="password"
              className="block text-sm font-medium text-gray-700"
            >
              Password
            </label>
            <div className="mt-1">
              <input
                id="password"
                type="password"
                autoComplete="current-password"
                disabled={isLoading}
                {...register("password", { required: "Password is required" })}
                className={`w-full rounded-md border px-3 py-2 ${
                  errors.password ? "border-red-500" : "border-gray-300"
                }`}
              />
              {errors.password && (
                <p className="mt-1 text-sm text-red-600">
                  {errors.password.message as string}
                </p>
              )}
            </div>
          </div>

          <div>
            <button
              type="submit"
              disabled={isLoading}
              className="flex w-full justify-center rounded-md bg-indigo-600 px-3 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:opacity-50"
            >
              {type === "sign-in" ? "Sign in" : "Sign up"}
            </button>
          </div>
        </form>

        <div className="mt-6">
          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-gray-300" />
            </div>
            <div className="relative flex justify-center text-sm">
              <span className="bg-white px-2 text-gray-500">
                Or continue with
              </span>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-3">
            <button
              onClick={() => socialAction("google")}
              disabled={isLoading}
              className="inline-flex w-full justify-center rounded-md bg-white px-4 py-2 text-gray-500 shadow-sm ring-1 ring-inset ring-gray-300 hover:bg-gray-50 focus:outline-offset-0 disabled:opacity-50"
            >
              <FcGoogle className="h-5 w-5" />
              <span className="ml-2">Google</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
