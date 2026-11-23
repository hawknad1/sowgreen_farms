import twilio, { Twilio } from "twilio"

const accountSid = process.env.TWILIO_ACCOUNT_SID
const authToken = process.env.TWILIO_AUTH_TOKEN

const twilioClient: Twilio | null =
  accountSid && authToken ? twilio(accountSid, authToken) : null

export default twilioClient
