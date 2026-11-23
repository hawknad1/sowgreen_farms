import { auth } from "@/auth"
import prisma from "@/lib/prismadb"
import type { AccountProfile } from "@/types/account-profile"
import { redirect } from "next/navigation"
import ProfileClient from "./ProfileClient"

export const dynamic = "force-dynamic"

export default async function ProfilePage() {
  const session = await auth()
  const email = session?.user?.email?.trim()
  if (!email) redirect("/sign-in?callbackUrl=/account/profile")

  const user = await prisma.user.findUnique({
    where: { email },
    select: {
      name: true,
      email: true,
      phone: true,
      image: true,
      dateOfBirth: true,
      address: true,
      city: true,
      region: true,
      country: true,
      whatsappOptIn: true,
      balance: true,
      createdAt: true,
      orders: {
        orderBy: { createdAt: "desc" },
        take: 3,
        select: {
          id: true,
          orderNumber: true,
          status: true,
          createdAt: true,
          total: true,
          subtotal: true,
          deliveryFee: true,
          paymentAction: true,
          paymentMode: true,
          cardType: true,
          last4Digits: true,
          _count: { select: { products: true } },
          shippingAddress: {
            select: {
              address: true,
              city: true,
              region: true,
              country: true,
              phone: true,
            },
          },
        },
      },
    },
  })

  if (!user?.email) redirect("/sign-in?callbackUrl=/account/profile")

  const latestAddress = user.orders[0]?.shippingAddress
  const profile: AccountProfile = {
    name: user.name ?? "Customer",
    email: user.email,
    phone: user.phone?.trim() || latestAddress?.phone || "",
    image: user.image,
    dateOfBirth: user.dateOfBirth ?? "",
    address: user.address?.trim() || latestAddress?.address || "",
    city: user.city?.trim() || latestAddress?.city || "",
    region: user.region?.trim() || latestAddress?.region || "",
    country: user.country?.trim() || latestAddress?.country || "Ghana",
    whatsappOptIn: user.whatsappOptIn ?? false,
    balance: user.balance,
    createdAt: user.createdAt.toISOString(),
    recentOrders: user.orders.map((order) => ({
      id: order.id,
      orderNumber: order.orderNumber,
      status: order.status ?? "processing",
      createdAt: order.createdAt.toISOString(),
      total: order.total ?? order.subtotal ?? 0,
      deliveryFee: order.deliveryFee ?? 0,
      itemCount: order._count.products,
      paymentAction: order.paymentAction ?? "pending",
      paymentMode: order.paymentMode ?? "unknown",
      cardType: order.cardType,
      last4Digits: order.last4Digits,
    })),
  }

  return <ProfileClient profile={profile} />
}
