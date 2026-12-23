import { AuthDialog } from "@/components/forms/AuthDialog"
import SignInForm from "@/components/forms/SignInForm"

export default function SignInInterception() {
  return (
    <AuthDialog title="Sign in">
      <SignInForm />
    </AuthDialog>
  )
}
