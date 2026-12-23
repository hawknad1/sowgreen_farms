import { requireUser } from "@/lib/api/authz"
import { parseJsonWithSchema } from "@/lib/api/validation"
import prisma from "@/lib/prismadb"
import { revalidatePath } from "next/cache"
import { NextResponse } from "next/server"
import { z } from "zod"
import { CustomerNameSchema } from "@/lib/validations/auth"

const optionalText = (maximum: number) =>
  z.string().trim().max(maximum).transform((value) => value || null)

const profileSchema = z.object({
  name: CustomerNameSchema,
  phone: z
    .string()
    .trim()
    .max(20)
    .refine(
      (value) => !value || /^[+\d][\d\s()-]{6,19}$/.test(value),
      "Enter a valid phone number",
    )
    .transform((value) => value || null),
  dateOfBirth: z
    .string()
    .trim()
    .refine((value) => !value || /^\d{4}-\d{2}-\d{2}$/.test(value), "Invalid date")
    .refine(
      (value) => {
        if (!value) return true
        const date = new Date(`${value}T00:00:00Z`)
        return (
          !Number.isNaN(date.valueOf()) &&
          date.toISOString().slice(0, 10) === value
        )
      },
      "Invalid date",
    )
    .refine(
      (value) => !value || new Date(`${value}T00:00:00Z`) <= new Date(),
      "Date of birth cannot be in the future",
    )
    .transform((value) => value || null),
  address: optionalText(250),
  city: optionalText(100),
  region: optionalText(100),
  country: optionalText(100),
  whatsappOptIn: z.boolean(),
})

export async function PATCH(request: Request) {
  const userResult = await requireUser()
  if (!userResult.ok) return userResult.response

  const parsed = await parseJsonWithSchema(request, profileSchema)
  if (!parsed.ok) return parsed.response

  const actor = await prisma.user.findUnique({
    where: { email: userResult.email },
    select: { id: true },
  })
  if (!actor) {
    return NextResponse.json({ message: "User not found" }, { status: 404 })
  }

  const user = await prisma.user.update({
    where: { id: actor.id },
    data: parsed.data,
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
      updatedAt: true,
    },
  })

  revalidatePath("/account/profile")
  return NextResponse.json({ user })
}
