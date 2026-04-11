import Link from "next/link"
import { GithubLogo } from "@phosphor-icons/react/dist/ssr"
import { ModeToggle } from "@/components/mode-toggle"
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
          <a
            href="https://github.com/Jellypod-Inc/clawcast"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Clawcast on GitHub"
            className="hover:text-foreground transition-colors inline-flex items-center"
          >
            <GithubLogo weight="fill" className="size-4" />
          </a>
        </div>
        <ModeToggle />
      </div>
      <p className="text-center mt-4 italic">
        Clawcast is powered by{" "}
        <a href="https://speechsdk.dev" target="_blank" rel="noopener noreferrer" className="hover:text-foreground transition-colors">SpeechSDK</a>, a free, open-source product by{" "}
        <a href="https://jellypod.com/" target="_blank" rel="noopener noreferrer" className="hover:text-foreground transition-colors">Jellypod</a>.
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
