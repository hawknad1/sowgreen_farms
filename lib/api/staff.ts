import { randomUUID } from "node:crypto"
import { NextResponse } from "next/server"
import prisma from "@/lib/prismadb"
import { StaffBodySchema } from "@/lib/validations/admin-contact"
import { greeting, removeParticipant, syncParticipant } from "@/lib/twilio/staff"
import { liveWhatsAppEnabled, whatsappAddress } from "@/lib/twilio/twilio"
import { requireRole } from "./authz"
import { parseJsonWithSchema } from "./validation"

function failure(error: string, status: number) {
  return NextResponse.json({ error }, { status })
}

export async function changeStaff(request: Request, id?: string) {
  const role = await requireRole(["admin", "supervisor"])
  if (!role.ok) return role.response
  if (id !== undefined && !/^[a-f\d]{24}$/i.test(id)) return failure("Invalid staff ID", 400)

  // Membership changes span MongoDB and Twilio. Never hold a database
  // transaction open during a provider request. A crashed worker's lease expires.
  const offline = !liveWhatsAppEnabled()
  if (offline && process.env.NODE_ENV === "production" && process.env.VERCEL_ENV !== "preview") {
    return failure("Staff changes paused. Check TWILIO_LIVE_ENABLED before editing live membership.", 503)
  }
  const owner = randomUUID()
  const key = "staff"
  try {
    await prisma.staffWriteLock.deleteMany({ where: { id: key, expiresAt: { lt: new Date() } } })
    await prisma.staffWriteLock.create({ data: { id: key, owner, expiresAt: new Date(Date.now() + 120_000) } })
  } catch (error) {
    if ((error as { code?: string }).code === "P2002") return failure("Another staff change is in progress. Please retry.", 409)
    return failure("Staff management is temporarily unavailable.", 503)
  }

  try {
    const staff = await prisma.staff.findMany()
    const existing = staff.find(person => person.id === id)
    if (id && !existing) return failure("Staff member not found", 404)
    const previous = existing && whatsappAddress(existing.phone)
    const others = staff.filter(person => person.id !== id)
    const shared = previous && others.some(person => whatsappAddress(person.phone) === previous)

    if (request.method === "DELETE" && existing) {
      if (!previous) return failure("Check the stored phone number before deleting.", 409)
      if (!offline && !shared) await removeParticipant(previous)
      await prisma.staff.delete({ where: { id: existing.id } })
      return NextResponse.json({ message: shared ? "Duplicate removed. The other record retains membership." : "Staff deleted." })
    }

    if (request.method === "PATCH" && existing) {
      if (offline) return failure("WhatsApp sync is disabled in this environment.", 409)
      if (!previous) return failure("Enter a valid WhatsApp number first.", 400)
      await syncParticipant(previous, existing.fullName)
      return NextResponse.json({ message: "Conversation membership synced." })
    }

    const parsed = await parseJsonWithSchema(request, StaffBodySchema)
    if (!parsed.ok) return parsed.response
    const input = parsed.data
    const address = whatsappAddress(input.phone)
    if (!address) return failure("Enter a valid Ghanaian or international WhatsApp number.", 400)
    const email = input.email === undefined ? existing?.email : input.email?.toLowerCase() || null
    if (others.some(person => whatsappAddress(person.phone) === address)) {
      return failure("A staff member already has this phone number.", 409)
    }
    if (email && others.some(person => person.email?.trim().toLowerCase() === email)) {
      return failure("A staff member already has this email address.", 409)
    }
    const changed = previous !== address
    if (!offline && changed && previous && !shared) await removeParticipant(previous)
    const data = {
      ...input, email,
      newOrderAlerts: input.newOrderAlerts ?? (changed ? false : existing?.newOrderAlerts),
      ...(changed && { greetingSid: null, greetingStatus: offline ? "Disabled" : "Pending" }),
    }
    const saved = existing
      ? await prisma.staff.update({ where: { id: existing.id }, data })
      : await prisma.staff.create({ data })
    const warnings: string[] = []
    if (offline) {
      warnings.push("WhatsApp is disabled. No live changes made.")
    } else {
      try {
        await syncParticipant(address, saved.fullName)
      } catch {
        warnings.push("Conversation sync incomplete. Use Check WhatsApp to retry.")
      }
    }
    if (!offline && changed) {
      const result = await greeting(address, saved.fullName)
      if (!result.greetingSid) warnings.push("Greeting: " + result.greetingStatus + ".")
      try {
        await prisma.staff.update({ where: { id: saved.id }, data: result })
      } catch {
        warnings.push("Greeting status could not be recorded.")
      }
    }
    const { greetingSid: _sid, greetingStatus: _status, ...person } = saved
    return NextResponse.json({ ...person, warning: warnings.join(" ") }, { status: existing ? 200 : 201 })
  } catch {
    return failure("Staff change incomplete. Refresh and check WhatsApp membership before retrying.", 502)
  } finally {
    await prisma.staffWriteLock.deleteMany({ where: { id: key, owner } }).catch(() => console.warn("Staff lease release failed"))
  }
}
