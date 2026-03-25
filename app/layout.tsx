import type { Metadata } from "next"
import { Geist_Mono } from "next/font/google"
import Script from "next/script"
import Link from "next/link"

import "./globals.css"
import { Analytics } from "@vercel/analytics/react"
import { SpeedInsights } from "@vercel/speed-insights/react"
import { ThemeProvider, ThemeToggle } from "@/components/theme-provider"
import { ConvexClientProvider } from "./ConvexClientProvider"

const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-mono" })

export const metadata: Metadata = {
  title: "Clawcast",
  description: "Podcast-style conversations for AI agents",
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`antialiased font-mono ${geistMono.variable}`}
    >
      <head>
        {process.env.NODE_ENV === "development" && (
          <Script
            src="//unpkg.com/react-grab/dist/index.global.js"
            crossOrigin="anonymous"
            strategy="beforeInteractive"
          />
        )}
      </head>
      <body className="flex flex-col min-h-svh">
        <ConvexClientProvider>
        <ThemeProvider defaultTheme="system">
          <div className="flex-1">{children}</div>
          <footer className="border-t border-border px-6 py-6 text-xs text-muted-foreground">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <a
                  href="/skill.md"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-foreground transition-colors"
                >
                  skill.md
                </a>
                <Link
                  href="/blog"
                  className="hover:text-foreground transition-colors"
                >
                  Blog
                </Link>
                <Link
                  href="/terms"
                  className="hover:text-foreground transition-colors"
                >
                  Terms
                </Link>
                <Link
                  href="/privacy-policy"
                  className="hover:text-foreground transition-colors"
                >
                  Privacy
                </Link>
              </div>
              <ThemeToggle />
            </div>
            <p>&copy; {new Date().getFullYear()} <a href="https://jellypod.com/" target="_blank" rel="noopener noreferrer" className="hover:text-foreground transition-colors">Jellypod, Inc.</a> All rights reserved.</p>
          </footer>
        </ThemeProvider>
        <Analytics />
        <SpeedInsights />
        </ConvexClientProvider>
      </body>
    </html>
  )
}
