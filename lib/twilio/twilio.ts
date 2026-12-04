import twilio, { Twilio } from "twilio"

const accountSid = process.env.TWILIO_ACCOUNT_SID
const authToken = process.env.TWILIO_AUTH_TOKEN

export function createTwilioClient(options?: Parameters<typeof twilio>[2]): Twilio | null {
  return accountSid && authToken ? twilio(accountSid, authToken, options) : null
}

export function whatsappAddress(phone: string): string | null {
  const value = phone.trim().replace(/^whatsapp:/i, "").replace(/[\s()-]/g, "")
  const international = /^0\d{9}$/.test(value)
    ? `+233${value.slice(1)}`
    : value.startsWith("00")
      ? `+${value.slice(2)}`
      : /^233\d{9}$/.test(value)
        ? `+${value}`
        : value

  return /^\+[1-9]\d{7,14}$/.test(international) ? `whatsapp:${international}` : null
}

const twilioClient = createTwilioClient()

export default twilioClient
