"use client"
import React, { useEffect, useState } from "react"
import { Staff } from "@/types"
import WhatsAppCheck from "./WhatsAppCheck"
import StaffTable from "./StaffTable"

const StaffPage = () => {
  const [list, setList] = useState<Staff[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    async function getStaffList() {
      try {
        const res = await fetch("/api/management/staff", {
          signal: controller.signal,
          cache: "no-store",
        })

        if (!res.ok) throw new Error()
        const staffList = await res.json()
        if (!Array.isArray(staffList)) throw new Error()
        if (!controller.signal.aborted) setList(staffList)
      } catch {
        if (!controller.signal.aborted) setFailed(true)
      } finally {
        if (!controller.signal.aborted) setIsLoading(false)
      }
    }
    getStaffList()
    return () => controller.abort()
  }, [attempt])

  if (failed) return (
    <div className="space-y-3 p-6" role="alert">
      <p>Couldn’t load the staff list.</p>
      <button className="underline" onClick={() => {
        setFailed(false)
        setIsLoading(true)
        setAttempt(value => value + 1)
      }}>Retry</button>
    </div>
  )

  if (isLoading) {
    return (
      <div className="flex justify-center items-center w-full h-screen">
        <span className="loading loading-spinner loading-lg"></span>
      </div>
    )
  }

  return (
    <div className="py-4">
      <WhatsAppCheck staff={list} />
      <StaffTable data={list} />
    </div>
  )
}

export default StaffPage
