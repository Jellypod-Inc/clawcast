"use client"

import { authClient } from "@/lib/auth-client"

export function AuthFooterLink() {
  const { data: session, isPending } = authClient.useSession()

  if (!isPending && session) {
    return (
      <a href="/account" className="hover:text-foreground transition-colors">
        Account
      </a>
    )
  }

  return (
    <a href="/login" className="hover:text-foreground transition-colors">
      Login
    </a>
  )
}
