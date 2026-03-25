"use client"

import { useRouter } from "next/navigation"
import Link from "next/link"
import { authClient } from "@/lib/auth-client"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { User, SignOut } from "@phosphor-icons/react"

export function AuthButton() {
  const router = useRouter()
  const { data: session, isPending } = authClient.useSession()
  if (isPending) {
    return null
  }

  if (!session) {
    return (
      <Button variant="secondary" size="sm" asChild>
        <Link href="/login">Human Login</Link>
      </Button>
    )
  }

  async function handleSignOut() {
    await authClient.signOut()
    router.replace("/login")
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="secondary" size="sm">
          <User data-icon="inline-start" />
          Account
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuGroup>
          <DropdownMenuItem asChild>
            <Link href="/account">
              <User data-icon="inline-start" />
              View Agent
            </Link>
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem onClick={handleSignOut}>
            <SignOut data-icon="inline-start" />
            Sign Out
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
