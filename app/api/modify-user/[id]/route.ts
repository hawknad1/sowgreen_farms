import { auth } from "@/auth"
import prisma from "@/lib/prismadb"
import { Prisma } from "@prisma/client"
import { NextResponse } from "next/server"
import { z } from "zod"
import { customerUserFields } from "@/lib/api/customer-fields"
import { AuthEmailSchema, CustomerNameSchema } from "@/lib/validations/auth"

const optionalString = z.preprocess(
  (v) => (v === null || v === "" ? undefined : v),
  z.string().trim().max(250).optional()
)

const optionalEmail = z.preprocess(
  (v) => (v === null || v === "" ? undefined : v),
  AuthEmailSchema.optional()
)

function parseRouteEmail(paramId: string): string {
  try {
    return decodeURIComponent(paramId).trim()
  } catch {
    return paramId.trim()
  }
}

const ModifyUserBodySchema = z.object({
  /** Preferred; use when changing stored email (admins). */
  newEmail: optionalEmail,
  /** Legacy alias for `newEmail` (non-profile clients). */
  email: optionalEmail,
  phone: optionalString,
  name: z.preprocess((value) => value === null || value === "" ? undefined : value, CustomerNameSchema.optional()),
  address: optionalString,
  city: optionalString,
  country: optionalString,
  region: optionalString,
  dateOfBirth: optionalString,
})

export async function PUT(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params
  try {
    const session = await auth()
    if (!session?.user?.email) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 })
    }

    const sessionEmail = session.user.email.trim()
    const targetEmail = parseRouteEmail(params.id)

    const actor = await prisma.user.findUnique({
      where: { email: sessionEmail },
      select: { id: true, role: true },
    })

    const isPrivileged =
      actor?.role === "admin" || actor?.role === "supervisor"

    if (!isPrivileged && sessionEmail !== targetEmail) {
      return NextResponse.json({ message: "Forbidden" }, { status: 403 })
    }

    let json: unknown
    try {
      json = await req.json()
    } catch {
      return NextResponse.json({ message: "Invalid JSON body" }, { status: 400 })
    }

    const parsed = ModifyUserBodySchema.safeParse(json)
    if (!parsed.success) {
      const first =
        parsed.error.issues[0]?.message ??
        "Invalid input"
      return NextResponse.json({ message: first }, { status: 400 })
    }

    const {
      newEmail: newEmailField,
      email: emailAlias,
      phone,
      name,
      address,
      city,
      country,
      region,
      dateOfBirth,
    } = parsed.data

    const effectiveNewEmail = newEmailField ?? emailAlias

    if (
      !isPrivileged &&
      typeof effectiveNewEmail === "string" &&
      effectiveNewEmail.trim() !== targetEmail
    ) {
      return NextResponse.json(
        { message: "Changing email is not allowed from this endpoint" },
        { status: 403 }
      )
    }

    const user = await prisma.user.findUnique({
      where: {
        email: targetEmail,
      },
      select: { id: true, role: true, email: true },
    })

    if (!user) {
      return NextResponse.json({ message: "User not found" }, { status: 404 })
    }

    if (!actor || (actor.role === "admin" && user.role !== "user" && actor.id !== user.id)) {
      return NextResponse.json({ message: "Forbidden" }, { status: 403 })
    }

    const data: Prisma.UserUpdateInput = {}
    if (name !== undefined) data.name = name
    if (phone !== undefined) data.phone = phone
    if (address !== undefined) data.address = address
    if (city !== undefined) data.city = city
    if (country !== undefined) data.country = country
    if (region !== undefined) data.region = region
    if (dateOfBirth !== undefined) data.dateOfBirth = dateOfBirth

    const newEmail = isPrivileged ? effectiveNewEmail?.toLowerCase() : undefined
    const changingEmail = newEmail && newEmail !== user.email?.toLowerCase()
    if (changingEmail) {
      data.email = newEmail
      data.emailVerified = null
      data.passwordChangedAt = new Date()
    }

    if (Object.keys(data).length === 0) {
      return NextResponse.json(
        { message: "No valid fields to update" },
        { status: 400 }
      )
    }

    const update = {
      where: { id: user.id, role: user.role, email: targetEmail },
      data,
      select: customerUserFields,
    }
    const updatedUser = changingEmail && newEmail
      ? await prisma.$transaction(async (tx) => {
          const duplicate = await tx.user.findFirst({
            where: { email: { equals: newEmail, mode: "insensitive" } },
            select: { id: true },
          })
          if (duplicate) return null
          await tx.passwordResetToken.deleteMany({ where: { email: { in: [targetEmail, newEmail] } } })
          return tx.user.update(update)
        })
      : await prisma.user.update(update)
    if (!updatedUser) {
      return NextResponse.json({ message: "Email already in use" }, { status: 409 })
    }

    return NextResponse.json(
      { message: "User updated successfully", user: updatedUser },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store, max-age=0",
        },
      }
    )
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json({ message: "Email already in use" }, { status: 409 })
    }
    console.error("Error updating user")
    return NextResponse.json(
      { message: "Internal server error" },
      { status: 500 }
    )
  }
}
