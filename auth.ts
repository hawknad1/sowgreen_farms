import NextAuth, { CredentialsSignin } from "next-auth"
import { PrismaAdapter } from "@auth/prisma-adapter"
import prisma from "./lib/prismadb"
import Google from "next-auth/providers/google"
import Credentials from "next-auth/providers/credentials"
import bcrypt from "bcryptjs"
import authConfig from "./auth.config"
import { enforceAuthLimit } from "@/lib/api/auth-rate-limit"
import { authAccountSelect, authThrottleEmail, findAuthAccount, hasAuthSessionVersion } from "@/lib/auth-account"
import { CustomerNameSchema, LoginSchema } from "@/lib/validations/auth"

const dummyPasswordHash = "$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi"

class LoginUnavailable extends CredentialsSignin { code = "temporarily_unavailable" }
class LoginThrottled extends CredentialsSignin { code = "try_again_later" }

export const { handlers, signIn, signOut, auth } = NextAuth({
  ...authConfig,
  theme: {
    logo: "/images/sowgreen.png",
  },
  adapter: PrismaAdapter(prisma),
  session: { strategy: "jwt" }, // Use JWT for session management
  pages: {
    signIn: "/sign-in",
  },
  providers: [
    Credentials({
      credentials: {
        name: { label: "Name", type: "text", placeholder: "Kwaku Dankwah" },
        email: {
          label: "Email",
          type: "email",
          placeholder: "kwaku@yahoo.com",
        },
        password: {
          label: "Password",
          type: "password",
        },
      },
      authorize: async (credentials) => {
        const parsed = LoginSchema.safeParse(credentials)
        if (!parsed.success) return null
        const { email, password } = parsed.data
        let allowed
        try {
          allowed = await enforceAuthLimit("password-login", authThrottleEmail(email), 8, 15 * 60_000)
        } catch {
          console.warn("Account login limiter unavailable")
          throw new LoginUnavailable()
        }
        if (!allowed.success) throw new LoginThrottled()
        const existingUser = await findAuthAccount(email)
        const passwordMatch = await bcrypt.compare(password, existingUser?.hashedPassword ?? dummyPasswordHash)
        if (!existingUser?.hashedPassword || !passwordMatch) return null

        return {
          id: existingUser.id,
          name: existingUser.name,
          email: existingUser.email,
          balance: existingUser.balance,
          role: existingUser.role, // Include role here
          passwordVersion: existingUser.passwordChangedAt?.getTime(),
        }
      },
    }),
    Google({
      profile(profile) {
        const name = CustomerNameSchema.safeParse(profile.name)
        return {
          id: profile.sub,
          email: profile.email,
          name: name.success ? name.data : null,
          image: profile.picture,
        }
      },
    }),
  ],
  useSecureCookies: process.env.NODE_ENV === "production",
  trustHost: true,
  callbacks: {
    async signIn({ account, profile }) {
      return account?.provider !== "google" || profile?.email_verified === true
    },
    async jwt({ token, user, account }) {
      const id = user?.id ?? token.id ?? token.sub
      if (typeof id !== "string" || !/^[a-f\d]{24}$/i.test(id)) return null
      const dbUser = await prisma.user.findUnique({ where: { id }, select: authAccountSelect })
      if (!dbUser?.email) return null

      const version = user
        ? account?.provider === "credentials"
          ? (user as { passwordVersion?: number }).passwordVersion
          : dbUser.passwordChangedAt?.getTime()
        : token.passwordVersion
      if (!hasAuthSessionVersion(version, dbUser.passwordChangedAt)) return null

      token.passwordVersion = version
      token.id = dbUser.id
      token.email = dbUser.email
      token.role = dbUser.role
      token.balance = dbUser.balance
      token.name = dbUser.name
      return token
    },
    async session({ session, token }) {
      // Add role from the token to the session
      session.user.role = token.role as string // Explicitly cast the role to string
      session.user.balance = token.balance as number // Explicitly cast the balance to number
      session.user.id = token.id as string
      session.user.email = token.email as string
      session.user.name = token.name as string

      return session
    },
  },
})
