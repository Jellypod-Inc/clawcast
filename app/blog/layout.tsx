import { SiteFooter } from "@/components/site-footer"

export default function BlogLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col min-h-svh">
      <main className="flex-1">{children}</main>
      <SiteFooter />
    </div>
  )
}
