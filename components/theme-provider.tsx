"use client"

import * as React from "react"
import { Moon } from "@phosphor-icons/react"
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
      defaultTheme="dark"
      disableTransitionOnChange
      {...props}
    >
      {children}
    </NextThemesProvider>
  )
}

const CYCLE = ["light", "dark"] as const
const LABELS: Record<string, string> = { light: "Lobster Light", dark: "Dark" }

function ThemeToggle() {
  const { theme, setTheme } = useTheme()

  const current = theme ?? "dark"
  const next = CYCLE[(CYCLE.indexOf(current as typeof CYCLE[number]) + 1) % CYCLE.length]

  const icon =
    current === "dark" ? <Moon className="h-[1.2rem] w-[1.2rem]" /> :
    <CrabIcon className="h-[1.2rem] w-[1.2rem]" />

  return (
    <Button variant="ghost" size="sm" onClick={() => setTheme(next)} className="gap-1.5 text-xs text-muted-foreground hover:text-foreground">
      {icon}
      {LABELS[current]}
    </Button>
  )
}

export { ThemeProvider, ThemeToggle }
