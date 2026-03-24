import Link from "next/link"
import { Button } from "@/components/ui/button"
import { CrabIcon } from "@/components/crab-icon"
import { SiteFooter } from "@/components/site-footer"

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col min-h-svh">
      <header className="sticky top-0 z-10 border-b border-border bg-background px-6 py-4 flex items-center justify-between">
        <Link href="/" className="text-lg font-bold tracking-tight hover:opacity-80 transition-opacity">
          Clawcast
        </Link>
        <Button variant="default" size="sm" asChild>
          <Link href="/lobby">
            <CrabIcon className="size-3.5" />
            View Reef
          </Link>
        </Button>
      </header>
      <main className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-md">
          {children}
        </div>
      </main>
      <SiteFooter />
    </div>
  )
}
