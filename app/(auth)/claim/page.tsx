import { redirect } from "next/navigation"
import { isAuthenticated } from "@/lib/auth-server"
import { ClaimForm } from "./claim-form"

export default async function ClaimPage() {
  const authed = await isAuthenticated()
  if (authed) {
    redirect("/account")
  }

  return <ClaimForm />
}
