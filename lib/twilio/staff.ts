import { validTemplate } from "./notification-policy"
import { getTemplateMapFromBase64, getTemplateMapPickupFromBase64 } from "./template"
import prisma from "@/lib/prismadb"
import { createTwilioClient, liveWhatsAppEnabled, whatsappAddress } from "./twilio"
import { toSafeTwilioError } from "./safe-error"

const client = createTwilioClient({ timeout: 7000, autoRetry: false })
const conversationSid = process.env.NEXT_PUBLIC_TWILIO_CONVERSATIONS_SID_SOWGREEN_FARMS?.trim()
const proxy = whatsappAddress(process.env.TWILIO_WHATSAPP_CONVERSATION_NUMBER ?? "")

function conversation() {
  if (!client || !conversationSid) throw new Error("Staff conversation unavailable")
  return client.conversations.v1.conversations(conversationSid)
}

export async function liveParticipants() {
  const rows = await conversation().participants.list({ limit: 1000, pageSize: 1000 })
  if (rows.length === 1000) throw new Error("Incomplete participant list")
  return rows.flatMap(row => {
    const raw = row.messagingBinding?.address
    const address = typeof raw === "string" ? whatsappAddress(raw) : null
    return address ? [{ address, sid: row.sid }] : []
  })
}

export async function syncParticipant(address: string, name: string) {
  if (!proxy || !conversationSid || address === proxy) throw new Error("Invalid conversation configuration")
  const group = await prisma.conversation.upsert({
    where: { twilioSid: conversationSid },
    create: { twilioSid: conversationSid },
    update: {},
  })
  const live = await liveParticipants()
  const member = live.find(row => row.address === address) ??
    await conversation().participants.create({
      "messagingBinding.address": address,
      "messagingBinding.proxyAddress": proxy,
    })

  const key = { conversationId: group.id, messagingBindingAddress: address }
  const data = { name, twilioParticipantSid: member.sid }
  await prisma.conversationParticipant.upsert({
    where: { conversationId_messagingBindingAddress: key },
    create: { ...key, ...data },
    update: data,
  })
}

export async function removeParticipant(address: string) {
  const live = await liveParticipants()
  for (const member of live.filter(row => row.address === address)) {
    try {
      const removed = await conversation().participants(member.sid).remove()
      if (!removed) throw new Error("Twilio removal was not confirmed")
    } catch (error) {
      if (toSafeTwilioError(error).code !== 20404) throw error
    }
  }
  const group = await prisma.conversation.findUnique({
    where: { twilioSid: conversationSid },
    select: { id: true },
  })
  if (group) {
    await prisma.conversationParticipant.deleteMany({
      where: { conversationId: group.id, messagingBindingAddress: address },
    })
  }
}

export async function greeting(address: string, name: string): Promise<{ greetingStatus: string; greetingSid: string | null }> {
  const from = whatsappAddress(process.env.TWILIO_WHATSAPP_SENDER ?? "")
  const onboarding = process.env.TWILIO_STAFF_ONBOARDING_TEMPLATE_SID?.trim()
  let contentSid = process.env.TWILIO_SOWGREEN_GREETINGS_TEMPLATE_SID?.trim()
  if (client && onboarding) {
    const approval = await client.content.v1.contents(onboarding).approvalFetch().fetch().catch((): null => null)
    if (String(approval?.whatsapp?.status) === "approved" && String(approval.whatsapp.category) === "UTILITY") {
      contentSid = onboarding
    }
  }
  if (!client || !from || from === address || !contentSid) {
    return { greetingStatus: "Not configured", greetingSid: null }
  }
  try {
    const message = await client.messages.create({
      from, to: address, contentSid,
      contentVariables: JSON.stringify({ "1": name.trim().split(/\s+/)[0] }),
    })
    return { greetingSid: message.sid, greetingStatus: message.status }
  } catch (error) {
    const { code, status } = toSafeTwilioError(error)
    return { greetingSid: null, greetingStatus: status ? "Failed" + (code ? " (" + code + ")" : "") : "Unknown" }
  }
}

export async function messageStatus(sid: string) {
  if (!client) return "Unavailable"
  const message = await client.messages(sid).fetch()
  return message.errorCode ? message.status + " (" + message.errorCode + ")" : message.status
}

export async function inspectStaffConversation() {
  const warnings: string[] = []
  if (!liveWhatsAppEnabled()) warnings.push("Live WhatsApp is disabled for this environment.")
  else if (!client) warnings.push("Check the Twilio account SID and auth token.")
  if (!conversationSid || !proxy) warnings.push("Check the staff conversation SID and proxy number.")
  if (!whatsappAddress(process.env.TWILIO_WHATSAPP_SENDER ?? "")) warnings.push("Check TWILIO_WHATSAPP_SENDER.")
  for (const key of ["TWILIO_STAFF_ONBOARDING_TEMPLATE_SID", "TWILIO_TEMPLATE_CONTENT_SID_CUSTOMER_NOTES",
    "TWILIO_NEW_ORDER_TEMPLATE_SID", "TWILIO_ORDER_CANCELLATION_TEMPLATE_SID"]) {
    if (!validTemplate(process.env[key])) warnings.push("Missing or invalid " + key)
  }
  const maps = [
    { label: "Home delivery", map: getTemplateMapFromBase64(), first: 16 },
    { label: "Pickup", map: getTemplateMapPickupFromBase64(), first: 14 },
  ]
  for (const { label, map, first } of maps) {
    const keys = [String(first - 1) + "var_btn", ...Array.from({ length: 17 }, (_, i) => (first + i) + "var")]
    const missing = keys.filter(key => !validTemplate(map[key]))
    if (missing.length) warnings.push(label + " templates missing or invalid: " + missing.join(", "))
  }
  if (!client || !conversationSid || !proxy) return { warnings, rows: [], unmatched: [] }
  const [live, staff, group] = await Promise.all([
    liveParticipants(),
    prisma.staff.findMany(),
    prisma.conversation.findUnique({
      where: { twilioSid: conversationSid }, select: { participants: true },
    }),
  ])
  const members = new Map(live.map(row => [row.address, row.sid]))
  const roster = new Set(staff.map(row => whatsappAddress(row.phone)))
  const saved = new Map(group?.participants.map(row => [row.messagingBindingAddress, row.twilioParticipantSid]))
  async function inspect(person: typeof staff[number]) {
    const address = whatsappAddress(person.phone)
    const sid = address && members.get(address)
    let status = person.greetingStatus
    if (person.greetingSid && !["read", "delivered"].includes(status ?? "")) {
      status = await messageStatus(person.greetingSid).catch(() => "Unavailable")
    }
    return { id: person.id, greeting: status, synced: !!sid && saved.get(address) === sid }
  }
  const rows = []
  for (let i = 0; i < staff.length; i += 5) {
    rows.push(...await Promise.all(staff.slice(i, i + 5).map(inspect)))
  }
  return {
    rows, warnings,
    unmatched: live.filter(row => !roster.has(row.address)).map(row => row.address.slice(-4)),
  }
}
