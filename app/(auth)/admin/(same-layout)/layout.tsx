import "@/app/globals.css"
import Header from "@/components/admin/Header"
import Sidebar from "@/components/admin/Sidebar"
import { Metadata } from "next"
import { Jost } from "next/font/google"
import { Toaster } from "react-hot-toast"
import { auth } from "@/auth"
import prisma from "@/lib/prismadb"
import { redirect } from "next/navigation"

const jost = Jost({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-jost",
})

export const metadata: Metadata = {
  title: "Admin | Sowgreen Farms",
  description: "Get your organic farm produce",
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const session = await auth()
  const email = session?.user?.email
  if (!email) redirect("/sign-in")

  const actor = await prisma.user.findUnique({
    where: { email },
    select: { role: true },
  })
  if (actor?.role !== "admin" && actor?.role !== "supervisor") {
    redirect("/")
  }

  return (
    <Sidebar canManageTax={actor.role === "supervisor"}>
      <div className={jost.className}>{children}</div>
      <Toaster />
    </Sidebar>
  )
}
