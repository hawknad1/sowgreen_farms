import prisma from "@/lib/prismadb"
import { NextRequest, NextResponse } from "next/server"
import { requireRole } from "@/lib/api/authz"

export async function PUT(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params
  const roleResult = await requireRole(["admin", "supervisor"])
  if (!roleResult.ok) return roleResult.response

  const id = params.id
  try {
    const { fullName, phone } = await req.json()

    if (!fullName || !phone) {
      return NextResponse.json(
        { message: "Valid gender, firstname, and lastname are required." },
        { status: 400 }
      )
    }

    const updatedRider = await prisma.dispatchRider.update({
      where: { id },
      data: { fullName, phone },
    })

    return NextResponse.json(updatedRider, { status: 200 })
  } catch (error) {
    console.error("Error updating rider:", error)
    return NextResponse.json(
      { message: "An error occurred while updating the rider." },
      { status: 500 }
    )
  }
}

export async function DELETE(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params
  const roleResult = await requireRole(["admin", "supervisor"])
  if (!roleResult.ok) return roleResult.response

  const { id } = params
  try {
    const deleteRider = await prisma.dispatchRider.delete({
      where: {
        id,
      },
    })
    return NextResponse.json(
      { message: "Rider deleted successfully" },
      { status: 200 }
    )
  } catch (error) {
    console.log(error)
    return NextResponse.json(
      { message: "Couldnt delete rider" },
      { status: 500 }
    )
  }
}

export async function GET(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params
  try {
    const roleResult = await requireRole(["admin", "supervisor"])
    if (!roleResult.ok) return roleResult.response

    const id = params.id
    const rider = await prisma.dispatchRider.findUnique({
      where: { id },
      include: { orders: true },
    })
    return NextResponse.json(rider)
  } catch (error) {
    return NextResponse.json(
      { message: "couldnt fetch rider!" },
      { status: 500 }
    )
  }
}
