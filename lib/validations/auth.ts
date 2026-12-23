import { z } from "zod"

export const CustomerNameSchema = z.string().trim().min(1, "Enter your name").max(100)
  .regex(/^(?:\p{L}\p{M}*)+(?:(?:\.? +|[\p{Pd}'’])(?:\p{L}\p{M}*)+)*\.?$/u,
    "Use letters, spaces, periods, hyphens, or apostrophes in your name")

export const AuthEmailSchema = z.string().trim().max(254).email("Enter a valid email address")
export const MIN_NEW_PASSWORD_LENGTH = 15
export const NewPasswordSchema = z.string().min(MIN_NEW_PASSWORD_LENGTH, `Use at least ${MIN_NEW_PASSWORD_LENGTH} characters`)
  .max(72, "Password is too long")
  .refine((value) => new TextEncoder().encode(value).length <= 72, "Use at most 72 bytes in your password")

export const ResetPasswordSchema = z.object({
  password: NewPasswordSchema,
  confirmPassword: z.string(),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords don't match",
  path: ["confirmPassword"],
})

export const LoginSchema = z.object({
  email: AuthEmailSchema,
  // Existing accounts may have been created before the bcrypt length check.
  password: z.string().min(1, "Enter your password").max(1_024, "Password is too long"),
})

export const SignupEmailSchema = z.object({ email: AuthEmailSchema })
export const SignupDetailsSchema = z.object({ name: CustomerNameSchema, password: NewPasswordSchema })
export const DirectSignupSchema = SignupDetailsSchema.extend({
  email: AuthEmailSchema.toLowerCase(),
  website: z.literal("").optional(),
}).strict()
export const EmailProofSchema = z.string().regex(/^[a-f\d]{24}\.[a-f\d]{64}$/, "Invalid verification link")
export const SignupCodeSchema = z.string().trim().regex(/^\d{6}$/, "Enter the six-digit code from your email")
export const SignupCodeDetailsSchema = SignupDetailsSchema.extend({ email: AuthEmailSchema, code: SignupCodeSchema })
export const SignupLinkDetailsSchema = SignupDetailsSchema.extend({ token: EmailProofSchema })
export const ResetProofSchema = z.union([z.string().regex(/^[a-f\d]{64}$/), z.string().uuid()])
