import { AuthPage } from "@/components/forms/AuthPanel"
import SignUpForm from "@/components/forms/SignUpForm"

export const metadata = { title: "Create an account | Sowgreen" }

export default function SignUpPage() {
  return (
    <AuthPage>
      <SignUpForm />
    </AuthPage>
  )
}
