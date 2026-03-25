import { redirect } from "next/navigation"
import { isAuthenticated } from "@/lib/auth-server"
import { ClaimForm } from "./claim-form"
import { AuthLegalFooter } from "@/components/auth-legal-footer"

export default async function ClaimPage() {
  const authed = await isAuthenticated()
  if (authed) {
    redirect("/account")
  }

  return (
    <div className="flex flex-col gap-4">
      <ClaimForm />
      <AuthLegalFooter action="continuing" />
    </div>
  )
}
