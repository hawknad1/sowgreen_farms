import { auth } from "@/auth"
import prisma from "@/lib/prismadb"
import { Prisma } from "@prisma/client"
import { NextResponse } from "next/server"
import { z } from "zod"

const optionalString = z.preprocess(
  (v) => (v === null || v === "" ? undefined : v),
  z.string().optional()
)

const optionalEmail = z.preprocess(
  (v) => (v === null || v === "" ? undefined : v),
  z.string().email("Invalid email address").optional()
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
  name: optionalString,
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
        parsed.error.flatten().fieldErrors.newEmail?.[0] ??
        parsed.error.flatten().formErrors[0] ??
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
    })

    if (!user) {
      return NextResponse.json({ message: "User not found" }, { status: 404 })
    }

    const data: Prisma.UserUpdateInput = {}
    if (name !== undefined) data.name = name
    if (phone !== undefined) data.phone = phone
    if (address !== undefined) data.address = address
    if (city !== undefined) data.city = city
    if (country !== undefined) data.country = country
    if (region !== undefined) data.region = region
    if (dateOfBirth !== undefined) data.dateOfBirth = dateOfBirth

    if (isPrivileged && effectiveNewEmail !== undefined) {
      data.email = effectiveNewEmail
    }

    if (Object.keys(data).length === 0) {
      return NextResponse.json(
        { message: "No valid fields to update" },
        { status: 400 }
      )
    }

    const updatedUser = await prisma.user.update({
      where: { id: user.id },
      data,
    })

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
    console.error("Error updating user:", error)
    return NextResponse.json(
      { message: "Internal server error" },
      { status: 500 }
    )
  }
}
