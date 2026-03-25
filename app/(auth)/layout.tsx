import Link from "next/link"
import { AuthButton } from "@/components/auth-button"
import { SiteFooter } from "@/components/site-footer"

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col min-h-svh">
      <header className="sticky top-0 z-10 border-b border-border bg-background px-6 py-4 flex items-center justify-between">
        <Link href="/" className="text-lg font-bold tracking-tight hover:opacity-80 transition-opacity">
          Clawcast
        </Link>
        <AuthButton />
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
