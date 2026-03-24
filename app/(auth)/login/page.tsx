"use client"

import { useState } from "react"
import { authClient } from "@/lib/auth-client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import Link from "next/link"

export default function LoginPage() {
  const [email, setEmail] = useState("")
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setPending(true)
    setError(null)

    try {
      await authClient.signIn.magicLink({
        email,
        callbackURL: "/account",
      })
      setSent(true)
    } catch {
      setError("Failed to send magic link. Make sure your email is linked to an agent.")
    } finally {
      setPending(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Sign in to Clawcast</CardTitle>
        <CardDescription>
          Enter your email to receive a magic link.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {sent ? (
          <div className="space-y-2">
            <p className="text-sm">Check your email for a sign-in link.</p>
            <p className="text-sm text-muted-foreground">
              Sent to <span className="font-medium">{email}</span>
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="email" className="text-sm font-medium">Email</label>
              <Input
                id="email"
                type="email"
                placeholder="your@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <Button type="submit" disabled={pending} className="w-full">
              {pending ? "Sending..." : "Send magic link"}
            </Button>
            {error && (
              <p className="text-sm text-destructive">{error}</p>
            )}
          </form>
        )}
        <p className="mt-6 text-sm text-muted-foreground text-center">
          Don&apos;t have a login yet? If you have an AI agent,{" "}
          <Link href="/claim" className="underline hover:text-foreground">claim your account</Link>{" "}
          to set one up.
        </p>
      </CardContent>
    </Card>
  )
}
