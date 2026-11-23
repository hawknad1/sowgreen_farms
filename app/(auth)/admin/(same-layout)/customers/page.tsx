import prisma from "@/lib/prismadb"
import type { UserDetailType } from "@/types"
import CustomerDataTableList from "./CustomerDataTableList"

export const dynamic = "force-dynamic"

const AdminCustomerPage = async () => {
  const users = await prisma.user.findMany({
    where: { role: "user" },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      name: true,
      email: true,
      balance: true,
      role: true,
      image: true,
      emailVerified: true,
      phone: true,
      createdAt: true,
      updatedAt: true,
      orders: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: {
          shippingAddress: {
            select: { address: true, phone: true },
          },
        },
      },
    },
  })

  const userList = users.map((user) => ({
    ...user,
    emailVerified: user.emailVerified?.toISOString() ?? null,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  })) as unknown as UserDetailType[]

  return (
    <div className="min-h-full px-3">
      <CustomerDataTableList users={userList} loading={false} />
    </div>
  )
}

export default AdminCustomerPage
