"use client"

import type { ReactNode } from "react"
import { useRouter } from "next/navigation"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"

export function AuthDialog({ title, children }: { title: string; children: ReactNode }) {
  const router = useRouter()
  return (
    <Dialog open onOpenChange={(open) => { if (!open) router.back() }}>
      <DialogContent
        aria-describedby={undefined}
        className="max-h-[calc(100dvh-1.5rem)] w-[calc(100%-1.5rem)] max-w-[500px] overflow-y-auto rounded-2xl border-0 bg-white px-5 py-5 sm:rounded-2xl sm:px-9 sm:py-7"
      >
        <DialogTitle className="sr-only">{title}</DialogTitle>
        {children}
      </DialogContent>
    </Dialog>
  )
}
