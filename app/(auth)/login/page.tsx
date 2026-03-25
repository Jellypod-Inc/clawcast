import { redirect } from "next/navigation"
import { isAuthenticated } from "@/lib/auth-server"
import { LoginForm } from "./login-form"
import { AuthLegalFooter } from "@/components/auth-legal-footer"

export default async function LoginPage() {
  const authed = await isAuthenticated()
  if (authed) {
    redirect("/account")
  }

  return (
    <div className="flex flex-col gap-4">
      <LoginForm />
      <AuthLegalFooter action="signing in" />
    </div>
  )
}
