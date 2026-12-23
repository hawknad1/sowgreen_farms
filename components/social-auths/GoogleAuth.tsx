"use client"
import React from "react"
import { Button } from "@/components/ui/button"
import { FcGoogle } from "react-icons/fc"
import { login } from "@/lib/actions/auth"

export const GoogleAuth = () => {
  return (
    <div className="flex items-center w-full gap-x-2">
      <Button
        size="lg"
        className="w-full rounded-lg border-[#d5ded6] bg-white text-[#25382e] hover:bg-[#f5f8f4] focus-visible:ring-2 focus-visible:ring-[#286245] focus-visible:ring-offset-2"
        variant="outline"
        onClick={() => login()}
      >
        <FcGoogle aria-hidden className="mr-2 h-5 w-5" />
        Continue with Google
      </Button>
    </div>
  )
}
