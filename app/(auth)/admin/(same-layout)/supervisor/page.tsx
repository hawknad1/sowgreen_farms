import { redirect } from "next/navigation"

export default function LegacySupervisorPage() {
  redirect("/admin/management/tax-rates")
}
