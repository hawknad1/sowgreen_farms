import { requireRole } from "@/lib/api/authz"
import { parseJsonWithSchema } from "@/lib/api/validation"
import prisma from "@/lib/prismadb"
import { revalidatePath } from "next/cache"
import { NextResponse } from "next/server"
import { z } from "zod"

const adjustmentSchema = z.object({
  action: z.enum(["credit", "debit"]),
  amount: z
    .number()
    .finite()
    .positive("Amount must be greater than zero")
    .max(1_000_000, "Amount is too large")
    .refine(
      (amount) => Math.abs(Math.round(amount * 100) - amount * 100) < 1e-8,
      "Amount cannot have more than two decimal places",
    ),
  reason: z.string().trim().min(3, "Enter a reason").max(500),
  requestId: z.string().uuid(),
})

const responseHeaders = { "Cache-Control": "no-store, max-age=0" }

export async function POST(
  request: Request,
  props: { params: Promise<{ id: string }> },
) {
  const roleResult = await requireRole(["admin", "supervisor"])
  if (!roleResult.ok) return roleResult.response

  const parsed = await parseJsonWithSchema(request, adjustmentSchema)
  if (!parsed.ok) return parsed.response

  const { id } = await props.params
  const { action, amount, reason, requestId } = parsed.data
  const delta = action === "credit" ? amount : -amount

  try {
    const priorAdjustment = await prisma.balanceAdjustment.findUnique({
      where: { requestId },
      select: { customerId: true, newBalance: true },
    })
    if (priorAdjustment) {
      if (priorAdjustment.customerId !== id) {
        return NextResponse.json(
          { error: "Request identifier has already been used" },
          { status: 409, headers: responseHeaders },
        )
      }
      return NextResponse.json(
        { user: { id, balance: priorAdjustment.newBalance }, replayed: true },
        { headers: responseHeaders },
      )
    }

    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.user.findFirst({
        where: { id, role: "user" },
        select: { id: true },
      })
      if (!existing) return null

      const user = await tx.user.update({
        where: { id },
        data: { balance: { increment: delta } },
        select: { id: true, balance: true, updatedAt: true },
      })
      const newBalance = Math.round(user.balance * 100) / 100
      const previousBalance = Math.round((newBalance - delta) * 100) / 100

      await tx.balanceAdjustment.create({
        data: {
          customerId: id,
          actorId: roleResult.actor.id,
          action,
          amount,
          previousBalance,
          newBalance,
          reason,
          requestId,
        },
      })

      return { ...user, balance: newBalance }
    })

    if (!result) {
      return NextResponse.json(
        { error: "Customer not found" },
        { status: 404, headers: responseHeaders },
      )
    }

    revalidatePath("/admin/customers")
    revalidatePath("/account/profile")
    return NextResponse.json({ user: result }, { headers: responseHeaders })
  } catch (error) {
    const code = (error as { code?: string } | null)?.code
    if (code === "P2023") {
      return NextResponse.json(
        { error: "Invalid customer identifier" },
        { status: 400, headers: responseHeaders },
      )
    }
    if (code === "P2002") {
      const replay = await prisma.balanceAdjustment.findUnique({
        where: { requestId },
        select: { customerId: true, newBalance: true },
      })
      if (replay?.customerId === id) {
        return NextResponse.json(
          { user: { id, balance: replay.newBalance }, replayed: true },
          { headers: responseHeaders },
        )
      }
      return NextResponse.json(
        { error: "This balance adjustment was already submitted" },
        { status: 409, headers: responseHeaders },
      )
    }
    console.error("Balance adjustment failed", {
      type: error instanceof Error ? error.name : "UnknownError",
      code,
    })
    return NextResponse.json(
      { error: "Unable to update customer balance" },
      { status: 500, headers: responseHeaders },
    )
  }
}
