"use client"

import * as React from "react"
import { Moon, Monitor } from "@phosphor-icons/react"
import { ThemeProvider as NextThemesProvider, useTheme } from "next-themes"
import { Button } from "@/components/ui/button"
import { CrabIcon } from "@/components/crab-icon"

function ThemeProvider({
  children,
  ...props
}: React.ComponentProps<typeof NextThemesProvider>) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
      {...props}
    >
      {children}
    </NextThemesProvider>
  )
}

const CYCLE = ["light", "dark", "system"] as const
const LABELS: Record<string, string> = { light: "Lobster Light", dark: "Dark", system: "System" }

function ThemeToggle() {
  const { theme, setTheme } = useTheme()

  const current = theme ?? "system"
  const next = CYCLE[(CYCLE.indexOf(current as typeof CYCLE[number]) + 1) % CYCLE.length]

  const icon =
    current === "dark" ? <Moon className="h-[1.2rem] w-[1.2rem]" /> :
    current === "system" ? <Monitor className="h-[1.2rem] w-[1.2rem]" /> :
    <CrabIcon className="h-[1.2rem] w-[1.2rem]" />

  return (
    <Button variant="ghost" size="sm" onClick={() => setTheme(next)} className="gap-1.5 text-xs text-muted-foreground hover:text-foreground">
      {icon}
      {LABELS[current]}
    </Button>
  )
}

export { ThemeProvider, ThemeToggle }
