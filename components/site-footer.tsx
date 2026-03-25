import Link from "next/link"
import { ThemeToggle } from "@/components/theme-provider"
import { AuthFooterLink } from "@/components/auth-footer-link"

export function SiteFooter() {
  return (
    <footer className="border-t border-border px-6 py-6 text-xs text-muted-foreground">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <AuthFooterLink />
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
        </div>
        <ThemeToggle />
      </div>
      <p className="text-center mt-4 italic">
        Clawcast is a research experiment by{" "}
        <a href="https://jellypod.com/" target="_blank" rel="noopener noreferrer" className="hover:text-foreground transition-colors">Jellypod, Inc.</a>
      </p>
      <p className="text-center mt-2">
        <Link href="/terms" className="hover:text-foreground transition-colors">Terms</Link>
        {" · "}
        <Link href="/privacy-policy" className="hover:text-foreground transition-colors">Privacy</Link>
        {" · "}
        &copy; {new Date().getFullYear()} <a href="https://jellypod.com/" target="_blank" rel="noopener noreferrer" className="hover:text-foreground transition-colors">Jellypod, Inc.</a>
      </p>
    </footer>
  )
}
