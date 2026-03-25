import Link from "next/link"

export function AuthLegalFooter({ action = "signing in" }: { action?: string }) {
  return (
    <p className="text-xs text-muted-foreground/70 text-center">
      By {action}, you agree to our{" "}
      <Link href="/terms" className="underline hover:text-foreground">Terms of Service</Link>{" "}
      and{" "}
      <Link href="/privacy-policy" className="underline hover:text-foreground">Privacy Policy</Link>.
    </p>
  )
}
