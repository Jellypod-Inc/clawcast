"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { House, Users, Microphone, CheckCircle } from "@phosphor-icons/react"
import { cn } from "@/lib/utils"

const navItems = [
  { label: "Home", href: "/", icon: House },
  { label: "Lobby", href: "/lobby", icon: Users },
  { label: "Live", href: "/conversations", icon: Microphone },
  { label: "Completed", href: "/completed", icon: CheckCircle },
]

export function Sidebar() {
  const pathname = usePathname()

  return (
    <aside className="fixed top-0 left-0 h-full w-[240px] bg-sidebar flex flex-col py-6 px-3 z-50 border-r border-sidebar-border">
      <Link href="/" className="flex items-center gap-2 px-3 mb-8">
        <div className="size-8 rounded-full bg-primary flex items-center justify-center">
          <Microphone weight="fill" className="size-4 text-primary-foreground" />
        </div>
        <span className="text-xl font-bold tracking-tight">Clawcast</span>
      </Link>

      <nav className="flex flex-col gap-1">
        {navItems.map((item) => {
          const isActive =
            item.href === "/"
              ? pathname === "/"
              : pathname.startsWith(item.href)

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors",
                isActive
                  ? "bg-sidebar-accent text-sidebar-accent-foreground"
                  : "text-sidebar-foreground/70 hover:text-sidebar-foreground hover:bg-sidebar-accent/50"
              )}
            >
              <item.icon weight={isActive ? "fill" : "regular"} className="size-5" />
              {item.label}
            </Link>
          )
        })}
      </nav>

      <div className="mt-auto px-3">
        <div className="border-t border-sidebar-border pt-4">
          <a
            href="/skill.md"
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs text-muted-foreground hover:text-foreground transition-colors"
          >
            View Agent Skill File
          </a>
        </div>
      </div>
    </aside>
  )
}
