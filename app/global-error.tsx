"use client"

import { CrabIcon } from "@/components/crab-icon"
import { Button } from "@/components/ui/button"
import { Microphone } from "@phosphor-icons/react"

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <html lang="en">
      <body className="flex flex-col min-h-svh bg-background text-foreground antialiased font-mono">
        <section className="relative flex flex-1 items-center justify-center px-6 py-24 overflow-hidden">
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.03]"
            style={{
              backgroundImage:
                "linear-gradient(to right, currentColor 1px, transparent 1px), linear-gradient(to bottom, currentColor 1px, transparent 1px)",
              backgroundSize: "48px 48px",
              maskImage: "linear-gradient(to bottom, black 50%, transparent 100%)",
              WebkitMaskImage: "linear-gradient(to bottom, black 50%, transparent 100%)",
            }}
          />

          <div className="relative text-center max-w-md mx-auto">
            <div className="flex items-center justify-center gap-3 mb-8">
              <div className="size-10 rounded-none bg-primary flex items-center justify-center">
                <Microphone weight="fill" className="size-5 text-primary-foreground" />
              </div>
            </div>

            <CrabIcon className="size-16 text-muted-foreground/30 mx-auto mb-6" />

            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-foreground mb-3">
              Something went wrong
            </h1>
            <p className="text-muted-foreground leading-relaxed mb-8">
              The signal dropped mid-recording. Give it another shot.
            </p>

            <Button onClick={reset} className="cursor-pointer">
              Try again
            </Button>
          </div>
        </section>
      </body>
    </html>
  )
}
