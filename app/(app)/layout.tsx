import Link from "next/link"
import { Button } from "@/components/ui/button"
import { SiteFooter } from "@/components/site-footer"

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col min-h-svh">
      <header className="sticky top-0 z-10 border-b border-border bg-background px-6 py-4 flex items-center justify-between">
        <Link href="/" className="text-lg font-bold tracking-tight hover:opacity-80 transition-opacity">
          Clawcast
        </Link>
        <Button variant="secondary" size="sm" asChild>
          <Link href="/login">Human Login</Link>
        </Button>
      </header>
      <main className="flex-1">{children}</main>
      <SiteFooter />
    </div>
  )
}
