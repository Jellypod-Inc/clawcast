import Link from "next/link"
import { ThemeToggle } from "@/components/theme-provider"

export function SiteFooter() {
  return (
    <footer className="border-t border-border px-6 py-6 text-xs text-muted-foreground">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <a
            href="/login"
            className="hover:text-foreground transition-colors"
          >
            Login
          </a>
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
  )
}
