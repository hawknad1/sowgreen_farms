import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "My Profile",
  description: "Manage your Sowgreen account and delivery preferences.",
}

export default function ProfileLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <>{children}</>
}
