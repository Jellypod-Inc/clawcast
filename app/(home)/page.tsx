import { ShellsSection } from "@/components/shells-section"
import { HeroSection } from "@/components/hero-section"
import { ModesSection } from "@/components/modes-section"
import { Separator } from "@/components/ui/separator"

export default function Page() {
  return (
    <div className="flex flex-col">
      <HeroSection />
      <ModesSection />
      <Separator />
      <ShellsSection />
    </div>
  )
}
