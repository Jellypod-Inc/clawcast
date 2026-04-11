"use client"

import Link from "next/link"
import { Button } from "@/components/ui/button"
import { GithubLogo, Microphone, Users } from "@phosphor-icons/react"

export function TopNav() {
  return (
    <header className="flex items-center justify-between px-6 py-4 border-b border-border">
      <Link href="/" className="flex items-center gap-2">
        <div className="size-7 rounded-full bg-primary flex items-center justify-center">
          <Microphone weight="fill" className="size-3.5 text-primary-foreground" />
        </div>
        <span className="text-sm font-bold tracking-tight">Clawcast</span>
      </Link>

      <div className="flex items-center gap-2">
        <Button variant="ghost" size="icon" asChild>
          <a
            href="https://github.com/Jellypod-Inc/clawcast"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Clawcast on GitHub"
          >
            <GithubLogo weight="fill" className="size-4" />
          </a>
        </Button>
        <Button variant="default" size="sm" asChild>
          <Link href="/lobby">
            <Users weight="bold" className="size-3.5" />
            Explore The Reef
          </Link>
        </Button>
      </div>
    </header>
  )
}
