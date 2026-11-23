// import cloudinary from "cloudinary"
// import { NextResponse } from "next/server"

// cloudinary.v2.config({
//   cloud_name: process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME,
//   api_key: process.env.NEXT_PUBLIC_CLOUDINARY_API_KEY,
//   api_secret: process.env.CLOUDINARY_API_SECRET,
// })

// const removeImage = async (publicId: string) => {
//   try {
//     const res = await cloudinary.v2.uploader.destroy(publicId)
//     console.log("image removed")
//   } catch (error) {
//     console.log(error)
//   }
// }

// export async function POST(req: Request) {
//   const { publicId } = await req.json()
//   await removeImage(publicId)
//   return NextResponse.json({ message: "Success" })
// }

import { parseJsonWithSchema } from "@/lib/api/validation"
import { requireRole } from "@/lib/api/authz"
import cloudinary from "cloudinary"
import { NextResponse } from "next/server"
import { z } from "zod"

cloudinary.v2.config({
  cloud_name: process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME,
  api_key: process.env.NEXT_PUBLIC_CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
})

const removeImage = async (publicId: string) => {
  try {
    const res = await cloudinary.v2.uploader.destroy(publicId)
    console.log(`Image with publicId ${publicId} removed:`, res.result)
    return { publicId, status: res.result }
  } catch (error) {
    console.error(`Failed to remove image with publicId ${publicId}:`, error)
    return { publicId, status: "error", error }
  }
}

const bodySchema = z
  .object({
    publicId: z.string().min(1).optional(),
    publicIds: z.array(z.string().min(1)).optional(),
  })
  .refine((v) => Boolean(v.publicId || (v.publicIds && v.publicIds.length > 0)), {
    message: "publicId or publicIds is required",
  })

export async function POST(req: Request) {
  try {
    const roleResult = await requireRole(["admin", "supervisor"])
    if (!roleResult.ok) return roleResult.response

    const parsed = await parseJsonWithSchema(req, bodySchema)
    if (!parsed.ok) return parsed.response
    const publicIds = parsed.data.publicIds ?? (parsed.data.publicId ? [parsed.data.publicId] : [])

    const results = await Promise.all(publicIds.map((id: string) => removeImage(id)))

    return NextResponse.json({
      message: "Image removal process completed",
      results,
    })
  } catch (error) {
    console.error("Error in POST endpoint:", error)
    return NextResponse.json(
      { message: "Failed to remove images", error },
      { status: 500 }
    )
  }
}
