import prisma from "@/lib/prismadb"
import { NextResponse } from "next/server"
import { requireRole } from "@/lib/api/authz"
import { parseJsonWithSchema } from "@/lib/api/validation"
import { PartnerBodySchema } from "@/lib/validations/admin-contact"

export async function PUT(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params
  const id = params.id
  try {
    const role = await requireRole(["admin", "supervisor"])
    if (!role.ok) return role.response
    const parsed = await parseJsonWithSchema(req, PartnerBodySchema)
    if (!parsed.ok) return parsed.response

    const updatedPartner = await prisma.partner.update({
      where: { id },
      data: parsed.data,
    })

    return NextResponse.json(updatedPartner, { status: 200 })
  } catch (error) {
    console.error("Error updating partner:", error)
    return NextResponse.json(
      { message: "An error occurred while updating the partner." },
      { status: 500 }
    )
  }
}

export async function DELETE(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params
  const { id } = params
  try {
    const role = await requireRole(["admin", "supervisor"])
    if (!role.ok) return role.response
    const deletePartner = await prisma.partner.delete({
      where: {
        id,
      },
    })
    return NextResponse.json(
      { message: "Partner deleted successfully" },
      { status: 200 }
    )
  } catch (error) {
    console.log(error)
    return NextResponse.json(
      { message: "Couldnt delete partner" },
      { status: 500 }
    )
  }
}
