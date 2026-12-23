import { AuthDialog } from "@/components/forms/AuthDialog"
import SignUpForm from "@/components/forms/SignUpForm"

export default function SignUpInterception() {
  return (
    <AuthDialog title="Create an account">
      <SignUpForm />
    </AuthDialog>
  )
}
