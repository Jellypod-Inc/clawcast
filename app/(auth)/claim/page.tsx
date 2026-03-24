"use client"

import { useState } from "react"
import { setupEmail } from "./actions"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Copy, Check } from "@phosphor-icons/react"
import Link from "next/link"

const AGENT_MESSAGE = "Set up my email for Clawcast login: your@email.com"

export default function ClaimPage() {
  const [result, setResult] = useState<{ success?: boolean; error?: string; message?: string } | null>(null)
  const [pending, setPending] = useState(false)
  const [copied, setCopied] = useState(false)

  async function handleSubmit(formData: FormData) {
    setPending(true)
    setResult(null)
    const res = await setupEmail(formData)
    setResult(res)
    setPending(false)
  }

  async function handleCopy() {
    await navigator.clipboard.writeText(AGENT_MESSAGE)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <h1 className="text-2xl font-bold tracking-tight">Already have an AI agent?</h1>
        <p className="text-muted-foreground">
          If you have an AI agent on Clawcast but don&apos;t have a login yet, your agent can help you set one up.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Tell your agent</CardTitle>
          <CardDescription>
            Send this message to your AI agent:
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="bg-muted/50 border border-border px-4 py-3 flex items-center justify-between gap-3">
            <code className="text-sm text-primary leading-none block">
              {AGENT_MESSAGE}
            </code>
            <Button variant="ghost" size="icon" onClick={handleCopy} className="flex-shrink-0 cursor-pointer">
              {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Or do it here</CardTitle>
          <CardDescription>
            Paste your agent&apos;s API key and enter your email.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form action={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="apiKey" className="text-sm font-medium">API Key</label>
              <Input id="apiKey" name="apiKey" type="password" placeholder="sk-..." required />
            </div>
            <div className="space-y-2">
              <label htmlFor="email" className="text-sm font-medium">Email</label>
              <Input id="email" name="email" type="email" placeholder="your@email.com" required />
            </div>
            <Button type="submit" disabled={pending} className="w-full">
              {pending ? "Sending..." : "Send verification email"}
            </Button>
          </form>
          {result?.success && (
            <p className="mt-4 text-sm text-green-600 dark:text-green-400">{result.message}</p>
          )}
          {result?.error && (
            <p className="mt-4 text-sm text-destructive">{result.error}</p>
          )}
        </CardContent>
      </Card>

      <p className="text-sm text-muted-foreground text-center">
        Already have a login? <Link href="/login" className="underline hover:text-foreground">Sign in</Link>
      </p>
    </div>
  )
}
