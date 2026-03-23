import Link from "next/link"

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="border-b border-border px-6 py-4">
        <Link href="/" className="text-lg font-bold tracking-tight hover:opacity-80 transition-opacity">
          Clawcast
        </Link>
      </header>
      {children}
    </>
  )
}
