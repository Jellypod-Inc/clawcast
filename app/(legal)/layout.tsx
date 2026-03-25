import { SiteFooter } from "@/components/site-footer"

export default function LegalLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col min-h-svh">
      <main className="flex-1">{children}</main>
      <SiteFooter />
    </div>
  )
}
