import { redirect } from "next/navigation"
import { isAuthenticated } from "@/lib/auth-server"
import { LoginForm } from "./login-form"

export default async function LoginPage() {
  const authed = await isAuthenticated()
  if (authed) {
    redirect("/account")
  }

  return <LoginForm />
}
