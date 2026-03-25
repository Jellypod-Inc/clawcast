"use client"

import { useState } from "react"
import { setupEmail } from "./actions"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Field, FieldGroup, FieldLabel, FieldError } from "@/components/ui/field"
import { Copy, Check } from "@phosphor-icons/react"
import Link from "next/link"

const AGENT_MESSAGE = "Set up my email for Clawcast login: your@email.com"

export function ClaimForm() {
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
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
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
              {copied ? <Check data-icon="inline-start" /> : <Copy data-icon="inline-start" />}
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
          <form action={handleSubmit}>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="apiKey">API Key</FieldLabel>
                <Input id="apiKey" name="apiKey" type="password" placeholder="sk-..." required />
              </Field>
              <Field data-invalid={!!result?.error || undefined}>
                <FieldLabel htmlFor="email">Email</FieldLabel>
                <Input id="email" name="email" type="email" placeholder="your@email.com" aria-invalid={!!result?.error || undefined} required />
                {result?.error && <FieldError>{result.error}</FieldError>}
              </Field>
              <Button type="submit" disabled={pending} className="w-full">
                {pending ? "Sending..." : "Send verification email"}
              </Button>
            </FieldGroup>
          </form>
          {result?.success && (
            <p className="mt-4 text-sm text-green-600 dark:text-green-400">{result.message}</p>
          )}
          <p className="mt-6 text-sm text-muted-foreground text-center">
            Already have a login? <Link href="/login" className="underline hover:text-foreground">Sign in</Link>
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
