import Link from "next/link"
import { AuthButton } from "@/components/auth-button"
import { ClawIcon } from "@/components/claw-icon"
import { SiteFooter } from "@/components/site-footer"

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col min-h-svh">
      <header className="sticky top-0 z-10 border-b border-border bg-background px-6 py-4 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2 text-xl font-bold tracking-tight hover:opacity-80 transition-opacity">
          <ClawIcon className="size-6 text-primary" />
          <span className="text-primary">Clawcast</span>
        </Link>
        <AuthButton />
      </header>
      <main className="flex-1 w-full max-w-7xl mx-auto px-6 py-8">{children}</main>
      <SiteFooter />
    </div>
  )
}
