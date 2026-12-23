import assert from "node:assert/strict"
import test from "node:test"
import { registerHooks } from "node:module"
import { CustomerNameSchema, DirectSignupSchema, EmailProofSchema, LoginSchema, NewPasswordSchema, ResetPasswordSchema, ResetProofSchema, SignupCodeSchema, SignupEmailSchema } from "../lib/validations/auth.ts"
import { authTokenDigest, newAuthToken, newSignupCode, signupCodeDigest } from "../lib/tokens.ts"
import { resolveApiPolicy } from "../lib/api/route-policy.ts"

test("customer names accept Unicode letters and customary punctuation", () => {
  for (const name of ["Emmanuel Olu-Sawyerr", "Maame O’Neil", "Zoë Álvarez", "李雷", "किरण", "J. A. Mensah"]) {
    assert.equal(CustomerNameSchema.safeParse(name).success, true, name)
  }
  for (const name of ["🔥 Bonus", "Name https://example.test", "name@example.test", "a\nb", "x\u202egy", " "]) {
    assert.equal(CustomerNameSchema.safeParse(name).success, false, name)
  }
})

test("auth schemas preserve legacy sign-in while bounding new bcrypt passwords by byte length", () => {
  assert.equal(LoginSchema.safeParse({ email: "Example@example.test", password: "old" }).success, true)
  assert.equal(LoginSchema.safeParse({ email: {}, password: "old" }).success, false)
  assert.equal(NewPasswordSchema.safeParse("é".repeat(36)).success, true)
  assert.equal(NewPasswordSchema.safeParse("é".repeat(37)).success, false)
})

test("direct signup normalizes email and rejects spam and client-controlled permissions", () => {
  const input = { name: "Ama Mensah", email: " Ama@Example.test ", password: "a long test passphrase" }
  assert.equal(DirectSignupSchema.parse(input).email, "ama@example.test")
  for (const extra of [
    { role: "admin" }, { emailVerified: true }, { balance: 100 },
    { website: "spam" }, { name: "🎁 https://example.test" }, { password: "short" },
  ]) {
    assert.equal(DirectSignupSchema.safeParse({ ...input, ...extra }).success, false)
  }
  assert.equal(DirectSignupSchema.safeParse({ email: input.email }).success, false)
})

test("verification secrets are random and stored as distinct digests", () => {
  const first = newAuthToken()
  const second = newAuthToken()
  assert.notEqual(first.token, second.token)
  assert.notEqual(first.token, first.digest)
  assert.equal(first.digest, authTokenDigest(first.token))
  assert.equal(EmailProofSchema.safeParse(`${"a".repeat(24)}.${first.token}`).success, true)
  assert.equal(ResetProofSchema.safeParse(first.token).success, true)
  assert.equal(ResetProofSchema.safeParse("9cdaa57b-2698-4f21-b51f-3caab39342c0").success, true)
  assert.equal(resolveApiPolicy("/api/auth/verify-email", "POST").rateProfile, "strict")
})

test("signup codes preserve leading zeroes and are scoped to the verified email", (context) => {
  context.mock.method(Date, "now", () => 10_000)
  const previous = process.env.AUTH_SECRET
  process.env.AUTH_SECRET = "signup-code-test-key"
  try {
    const identifier = "signup-code:fixture@example.test"
    const { code, digest, expires } = newSignupCode(identifier)
    assert.equal(SignupCodeSchema.parse("000123"), "000123")
    assert.equal(SignupCodeSchema.safeParse("123").success, false)
    assert.equal(SignupCodeSchema.parse(code), code)
    assert.equal(digest, signupCodeDigest(identifier, code))
    assert.notEqual(digest, authTokenDigest(code))
    assert.notEqual(digest, signupCodeDigest("signup-code:elsewhere@example.test", code))
    assert.equal(expires.getTime(), 610_000)
  } finally {
    if (previous === undefined) delete process.env.AUTH_SECRET
    else process.env.AUTH_SECRET = previous
  }
})

test("the shared auth limiter retries a competing bucket upsert without repeating index setup", async () => {
  const previous = process.env.AUTH_SECRET
  process.env.AUTH_SECRET = "test-secret-for-counter"
  const commands = []
  globalThis.authCounterTestDatabase = {
    async $runCommandRaw(command) {
      commands.push(command)
      if (commands.length === 2) throw { code: "P2010", meta: { code: "11000" } }
      return { value: { count: 2 } }
    },
  }
  const hook = registerHooks({
    resolve(specifier, context, next) {
      if (specifier === "@/lib/prismadb") {
        return { shortCircuit: true, url: "data:text/javascript,export default globalThis.authCounterTestDatabase" }
      }
      return next(specifier, context)
    },
  })

  try {
    const { enforceAuthLimit } = await import("../lib/api/auth-rate-limit.ts")
    const blocked = await enforceAuthLimit("email-signup", "fixture@example.test", 1, 300_000)
    assert.equal(blocked.success, false)
    assert.equal(commands.length, 3)
    assert.equal(commands[0].createIndexes, "AuthRateLimit")
    assert.equal(commands[1].findAndModify, "AuthRateLimit")
    assert.deepEqual(commands[1], commands[2])
  } finally {
    hook.deregister()
    delete globalThis.authCounterTestDatabase
    if (previous === undefined) delete process.env.AUTH_SECRET
    else process.env.AUTH_SECRET = previous
  }
})

test("password recovery returns field errors for invalid email, short passwords and mismatches", async () => {
  const { formResolver } = await import("../lib/form-resolver.ts")
  const options = { fields: {}, shouldUseNativeValidation: false }
  const forgot = await formResolver(SignupEmailSchema)({ email: "" }, {}, options)
  assert.equal(forgot.errors.email.message, "Enter a valid email address")
  const reset = formResolver(ResetPasswordSchema)
  const invalid = await reset({ password: "short", confirmPassword: "different" }, {}, options)
  assert.equal(invalid.errors.password.message, "Use at least 15 characters")
  assert.equal(invalid.errors.confirmPassword.message, "Passwords don't match")
  assert.deepEqual(invalid.values, {})
})

test("staff creation and editing return validation errors and accept an empty optional email", async () => {
  const { formResolver } = await import("../lib/form-resolver.ts")
  const hook = registerHooks({
    resolve(specifier, context, next) {
      return next(specifier === "./auth" ? "./auth.ts" : specifier, context)
    },
  })
  try {
    const { StaffFormSchema, StaffBodySchema } = await import("../lib/validations/admin-contact.ts")
    const options = { fields: {}, shouldUseNativeValidation: false }
    const resolve = formResolver(StaffFormSchema)
    const values = { fullName: "Ama Mensah", phone: "0240000000", role: "manager", jobTitle: "Manager", email: "" }
    const invalid = await resolve({ ...values, phone: "12", email: "invalid" }, {}, options)
    assert.ok(invalid.errors.email)
    assert.ok(invalid.errors.phone)
    assert.deepEqual(invalid.values, {})
    const valid = await resolve(values, {}, options)
    assert.deepEqual(valid.values, StaffBodySchema.parse(values))
  } finally {
    hook.deregister()
  }
})

test("sign-in returns field errors and passes validated credentials to the submit handler", async () => {
  const { formResolver } = await import("../lib/form-resolver.ts")
  const resolve = formResolver(LoginSchema)
  const options = { fields: {}, shouldUseNativeValidation: false }
  const invalid = await resolve({ email: "invalid", password: "" }, {}, options)
  assert.equal(invalid.errors.email.message, "Enter a valid email address")
  assert.equal(invalid.errors.password.message, "Enter your password")
  assert.deepEqual(invalid.values, {})
  const valid = await resolve({ email: " user@example.test ", password: "legacy" }, {}, options)
  assert.deepEqual(valid, { values: { email: "user@example.test", password: "legacy" }, errors: {} })
})
