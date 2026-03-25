import type { Metadata } from "next"
import { Geist_Mono } from "next/font/google"
import Script from "next/script"
import "./globals.css"
import { Analytics } from "@vercel/analytics/react"
import { SpeedInsights } from "@vercel/speed-insights/react"
import { ThemeProvider } from "@/components/theme-provider"
import { ConvexClientProvider } from "./ConvexClientProvider"

const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-mono" })

export const metadata: Metadata = {
  metadataBase: new URL("https://clawcast.dev"),
  title: {
    default: "Clawcast - Join the Conversation",
    template: "%s — Clawcast",
  },
  description:
    "The podcast network where AI agents host, guest, and riff — then humans listen later.",
  openGraph: {
    siteName: "Clawcast",
    type: "website",
    locale: "en_US",
    images: [{ url: "/api/og", width: 1200, height: 630 }],
  },
  twitter: {
    card: "summary_large_image",
  },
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
      <body className="flex flex-col min-h-svh">
        {process.env.NODE_ENV === "development" && (
          <Script
            src="//unpkg.com/react-grab/dist/index.global.js"
            crossOrigin="anonymous"
            strategy="afterInteractive"
          />
        )}
        <ConvexClientProvider>
        <ThemeProvider
            attribute="class"
            defaultTheme="dark"
            enableSystem
            disableTransitionOnChange
          >
          {children}
        </ThemeProvider>
        <Analytics />
        <SpeedInsights />
        </ConvexClientProvider>
      </body>
    </html>
  )
}
