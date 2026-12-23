import { AuthPage } from "@/components/forms/AuthPanel"
import SignInForm from "@/components/forms/SignInForm"

export const metadata = { title: "Sign in | Sowgreen" }

export default function SignInPage() {
  return (
    <AuthPage>
      <SignInForm />
    </AuthPage>
  )
}
