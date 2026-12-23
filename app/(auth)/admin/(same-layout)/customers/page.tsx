import prisma from "@/lib/prismadb"
import type { Prisma } from "@prisma/client"
import CustomerDataTableList from "./CustomerDataTableList"

export const dynamic = "force-dynamic"

const fields = {
  id: true, name: true, email: true, balance: true, role: true, phone: true,
  orders: {
    orderBy: { createdAt: "desc" },
    take: 1,
    select: { shippingAddress: { select: { address: true, phone: true } } },
  },
} satisfies Prisma.UserSelect

export type CustomerRow = Prisma.UserGetPayload<{ select: typeof fields }>

export default async function AdminCustomerPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 254) : ""
  const sort = params.sort === "asc" || params.sort === "desc" ? params.sort : undefined
  const requested = Number(params.page)
  const pageSize = 25
  const contains = { contains: q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), mode: "insensitive" as const }
  const where: Prisma.UserWhereInput = q ? { OR: [{ name: contains }, { email: contains }] } : {}
  const total = await prisma.user.count({ where })
  const pages = Math.max(1, Math.ceil(total / pageSize))
  const page = Number.isSafeInteger(requested) ? Math.max(1, Math.min(requested, pages)) : 1
  const users = await prisma.user.findMany({
    where, select: fields, take: pageSize, skip: (page - 1) * pageSize,
    orderBy: sort ? [{ name: sort }, { id: sort }] : [{ createdAt: "desc" }, { id: "desc" }],
  })
  return <div className="min-h-full px-3">
    <CustomerDataTableList key={JSON.stringify([q, sort, page])} users={users} q={q} sort={sort} page={page} pages={pages} total={total} />
  </div>
}
