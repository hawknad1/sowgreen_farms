import test from "node:test"
import assert from "node:assert/strict"
import { registerHooks } from "node:module"

const roster = []
const members = new Map()
const messages = []
const records = new Map()
let locked = false
let removalFailure = false
let order
const database = {
  staffWriteLock: {
    async create() {
      if (locked) throw { code: "P2002" }
      locked = true
    },
    async deleteMany({ where }) { if (where.owner) locked = false },
  },
  staff: {
    findMany: async () => roster.slice(),
    create: async ({ data }) => {
      const row = { ...data, id: "a".repeat(24) }
      roster.push(row)
      return row
    },
    update: async ({ where, data }) => Object.assign(roster.find(s => s.id === where.id), data),
    delete: async ({ where }) => roster.splice(roster.findIndex(s => s.id === where.id), 1),
  },
  order: { findUnique: async () => order },
  orderNotification: {
    createMany: async ({ data }) => {
      for (const row of data) records.set(row.id, row)
    },
    findMany: async ({ where }) => [...records.values()].filter(row =>
      row.orderVersion.getTime() === where.orderVersion.getTime()).map(row => ({ ...row })),
    updateMany: async ({ where, data }) => {
      const row = records.get(where.id)
      if (!row || row.attempts !== where.attempts || row.status !== where.status) return { count: 0 }
      const attempts = row.attempts + (data.attempts?.increment || 0)
      Object.assign(row, data, { attempts })
      return { count: 1 }
    },
    update: async ({ where, data }) => Object.assign(records.get(where.id), data),
  },
  conversation: { upsert: async () => ({ id: "group" }), findUnique: async () => ({ id: "group" }) },
  conversationParticipant: { upsert: async () => {}, deleteMany: async () => {} },
}
const participants = sid => ({
  async remove() {
    if (removalFailure) throw { status: 503 }
    return members.delete(sid)
  },
})
participants.list = async () => Array.from(members.values())
participants.create = async data => {
  const address = data["messagingBinding.address"]
  const row = { sid: address, messagingBinding: { address } }
  members.set(address, row)
  return row
}
let throttle = false
const fakeClient = {
  conversations: { v1: { conversations: () => ({ participants }) } },
  messages: {
    create: async data => {
      messages.push(data)
      if (throttle) {
        throttle = false
        throw { status: 429 }
      }
      if (data.to.endsWith("888")) throw new Error("timeout")
      if (data.to.endsWith("999")) throw { code: 63049, status: 400 }
      return { sid: String(messages.length), status: "queued" }
    },
  },
}

const sid = n => "HX" + String(n).repeat(32)
Object.assign(process.env, {
  NODE_ENV: "production", VERCEL_ENV: "production", TWILIO_LIVE_ENABLED: "true",
  TWILIO_TEMPLATE_CONTENT_SID_CUSTOMER_NOTES: sid(5),
  TWILIO_ACCOUNT_SID: "test", TWILIO_AUTH_TOKEN: "test",
  TWILIO_WHATSAPP_CONVERSATION_NUMBER: "+233200000000",
  TWILIO_WHATSAPP_SENDER: "+233200000000",
  TWILIO_SOWGREEN_GREETINGS_TEMPLATE_SID: "greeting",
  TWILIO_STAFF_ONBOARDING_TEMPLATE_SID: "",
  NEXT_PUBLIC_TWILIO_CONVERSATIONS_SID_SOWGREEN_FARMS: "group",
  TWILIO_TEMPLATE_MAP_BASE64: Buffer.from(JSON.stringify({"16var":sid(1),"15var_btn":sid(3)})).toString("base64"),
  TWILIO_TEMPLATE_MAP_PICKUP_BASE64: Buffer.from(JSON.stringify({"14var":sid(2),"13var_btn":sid(4)})).toString("base64"),
})
globalThis.staffTest = { database, fakeClient }
const mocks = {
  "@/lib/prismadb": "export default globalThis.staffTest.database",
  "./authz": "export async function requireRole(){return {ok:true}}",
  twilio: "export default () => globalThis.staffTest.fakeClient",
  "../utils": "export const formatCurrency = String",
  "next/server": "export const NextResponse = Response",
}
const hook = registerHooks({
  resolve(specifier, context, next) {
    if (mocks[specifier]) return { shortCircuit: true, url: "data:text/javascript," + encodeURIComponent(mocks[specifier]) }
    if (specifier.startsWith("@/lib/")) {
      return next(new URL("../" + specifier.slice(2) + ".ts", import.meta.url).href, context)
    }
    if (specifier.startsWith(".") && context.parentURL?.endsWith(".ts") && !context.parentURL.includes("node_modules")) {
      return next(specifier + ".ts", context)
    }
    return next(specifier, context)
  },
})
const { changeStaff } = await import("../lib/api/staff.ts")
const { notifyConfirmedOrder } = await import("../lib/twilio/order-confirmation.ts")
const { queueConfirmations } = await import("../lib/twilio/confirmation-queue.ts")
const { canRetry } = await import("../lib/twilio/notification-policy.ts")
hook.deregister()
async function queue(version) {
  order.updatedAt = new Date(version)
  await queueConfirmations(database, order)
}

const person = { phone: "0240000001", fullName: "Ama Mensah", email: "Ama@example.test", role: "manager", jobTitle: "Manager" }
function change(method, data, id) {
  return changeStaff(new Request("https://example.test", { method, body: JSON.stringify(data) }), id)
}

test("staff retries, conflicting edits, deletion failure and rejoining are safe", async () => {
  const attempts = await Promise.all([change("POST", person), change("POST", person)])
  assert.deepEqual(attempts.map(r => r.status).sort(), [201, 409])
  const { id } = roster[0]
  assert.equal((await change("POST", { ...person, email: "", phone: "+233 24 000 0001" })).status, 409)
  assert.equal((await change("POST", { ...person, phone: "0240000002", email: "ama@example.test" })).status, 409)
  assert.equal((await change("PATCH", undefined, id)).status, 200)
  assert.equal(messages.length, 1)
  roster.push({ ...person, phone: "0240000002", email: "other@example.test", id: "b".repeat(24) })
  assert.equal((await change("PUT", { ...person, phone: "0240000002" }, id)).status, 409)
  roster.pop()
  assert.equal((await change("PUT", { ...person, phone: "+233240000003" }, id)).status, 200)
  assert.deepEqual([...members.keys()], ["whatsapp:+233240000003"])
  removalFailure = true
  assert.equal((await change("DELETE", undefined, id)).status, 502)
  assert.equal(roster.length, 1)
  removalFailure = false
  assert.equal((await change("DELETE", undefined, id)).status, 200)
  assert.equal(members.size, 0)
  assert.equal((await change("POST", person)).status, 201)
  assert.equal(messages.length, 3)
})

test("home and pickup confirmations reach distinct staff and consenting customers independently", async () => {
  roster.splice(0, roster.length, person, { ...person, phone: "+233240000001" }, { ...person, phone: "0240000999" }, { ...person, phone: "0240000003" })
  messages.length = 0
  order = {
    id: "order", status: "confirmed", orderNumber: "SGTEST",
    shippingAddress: { name: "Customer", deliveryMethod: "Home Delivery", phone: "0240000004" },
    userWhatsappOptIn: { whatsappOptIn: true, customerPhone: "+233240000004" },
    products: [{ product: { title: "Amaranth" }, quantity: 1, price: 10 }],
  }
  await queue(1)
  await notifyConfirmedOrder(order.id, 1)
  await notifyConfirmedOrder(order.id, 1)
  assert.equal(messages.length, 4)
  assert.equal(new Set(messages.map(m => m.to)).size, 4)
  assert.ok(messages.every(m => m.contentSid === sid(1)))
  assert.equal([...records.values()].filter(r => r.status === "queued").length, 3)
  assert.equal([...records.values()].filter(r => r.status === "Failed (63049)").length, 1)
  order.shippingAddress.deliveryMethod = "Pickup"
  order.whatsappOptIn = false
  await queue(2)
  await notifyConfirmedOrder(order.id, 2)
  assert.equal(messages.length, 7)
  assert.ok(messages.slice(4).every(m => m.contentSid === sid(2) && !m.to.endsWith("004")))
})

function reset(phones) {
  records.clear()
  messages.length = 0
  roster.splice(0, roster.length, ...phones.map(phone => ({ ...person, phone })))
  order = {
    id: "order", status: "confirmed", orderNumber: "SGTEST",
    shippingAddress: { name: "Customer", deliveryMethod: "Home Delivery", phone: "0240000004" },
    products: [{ product: { title: "Amaranth" }, quantity: 1, price: 10 }],
  }
}

test("large confirmations use button templates and never publish arbitrary employees", async () => {
  reset(["0240000001"])
  order.specialNotes = "Leave at reception"
  order.products = Array(20).fill(order.products[0])
  for (const [version, method, count] of [[3,"Home Delivery",16],[4,"Pickup",14]]) {
    order.shippingAddress.deliveryMethod = method
    await queue(version)
    await notifyConfirmedOrder(order.id, version)
    const [confirmation, note] = messages.splice(0)
    assert.equal(confirmation.contentSid, sid(version))
    const variables = JSON.parse(confirmation.contentVariables)
    assert.equal(variables[count], order.id)
    assert.equal(Object.keys(variables).length, count)
    assert.ok(!confirmation.contentVariables.includes(person.phone))
    assert.ok(confirmation.contentVariables.includes("0546729407"))
    assert.equal(note.contentSid, sid(5))
    assert.equal(JSON.parse(note.contentVariables)[2], order.specialNotes)
  }
})

test("a pending batch resumes once and retries only eligible failed recipients", async () => {
  reset(["0240000999","0240000888","0240000001"])
  await queue(5)
  await Promise.all([notifyConfirmedOrder(order.id,5),notifyConfirmedOrder(order.id,5)])
  assert.equal(messages.length,3)
  const [failed,unknown,queued] = [...records.values()]
  assert.equal(canRetry(unknown),false)
  assert.equal(canRetry(queued),false)
  assert.equal(canRetry(failed),true)
  const retry = {id:failed.id,attempts:1}
  await Promise.all([notifyConfirmedOrder(order.id,5,retry),notifyConfirmedOrder(order.id,5,retry)])
  assert.equal(messages.length,4)
  roster.shift()
  await notifyConfirmedOrder(order.id,5,{...retry,attempts:2})
  assert.equal(messages.length,4)
  assert.equal(failed.status,"Recipient no longer eligible")
  assert.equal(canRetry({status:"failed",attempts:3}),false)
})

test("stale orders, disabled environments and missing template maps fail closed", async () => {
  reset(["0240000001"])
  process.env.NODE_ENV = "development"
  await queue(6)
  await notifyConfirmedOrder(order.id,6)
  assert.equal([...records.values()][0].status,"Disabled")
  process.env.NODE_ENV = "production"
  await queue(7)
  await notifyConfirmedOrder(order.id,6)
  const original = process.env.TWILIO_TEMPLATE_MAP_BASE64
  process.env.TWILIO_TEMPLATE_MAP_BASE64 = Buffer.from("{}").toString("base64")
  await notifyConfirmedOrder(order.id,7)
  process.env.TWILIO_TEMPLATE_MAP_BASE64 = original
  assert.equal(messages.length,0)
  const missing = [...records.values()].at(-1)
  assert.match(missing.status,/Not configured/)
  throttle = true
  await notifyConfirmedOrder(order.id,7,{id:missing.id,attempts:0})
  assert.equal(messages.length,2)
  assert.equal(missing.status,"queued")
})
