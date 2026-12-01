import twilio, { Twilio } from "twilio"

const accountSid = process.env.TWILIO_ACCOUNT_SID
const authToken = process.env.TWILIO_AUTH_TOKEN

export function createTwilioClient(options?: Parameters<typeof twilio>[2]): Twilio | null {
  return accountSid && authToken ? twilio(accountSid, authToken, options) : null
}

const twilioClient = createTwilioClient()

export default twilioClient
