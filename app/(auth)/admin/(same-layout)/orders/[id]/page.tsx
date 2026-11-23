import { auth } from "@/auth"
import AdminOrderDetailCard from "@/components/admin/orders/AdminOrderDetailCard"
import prisma from "@/lib/prismadb"
import type { Order } from "@/types"
import { notFound, redirect } from "next/navigation"

export const dynamic = "force-dynamic"

export default async function OrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const session = await auth()
  const email = session?.user?.email?.trim()
  if (!email) redirect("/sign-in?callbackUrl=/admin/orders")

  const { id } = await params
  if (!/^[a-f\d]{24}$/i.test(id)) notFound()

  const [actor, order] = await Promise.all([
    prisma.user.findUnique({
      where: { email },
      select: { role: true },
    }),
    prisma.order.findUnique({
      where: { id },
      include: {
        shippingAddress: true,
        dispatchRider: true,
        products: {
          include: {
            product: {
              include: {
                partner: true,
                variants: true,
              },
            },
          },
        },
      },
    }),
  ])

  if (actor?.role !== "admin" && actor?.role !== "supervisor") {
    redirect("/")
  }
  if (!order) notFound()

  // Match the JSON shape previously returned by /api/orders/[id].
  const serializedOrder = JSON.parse(JSON.stringify(order)) as Order

  return (
    <main className="min-h-screen bg-gray-50">
      <AdminOrderDetailCard orders={serializedOrder} />
    </main>
  )
}
