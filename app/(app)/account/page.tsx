import { redirect } from "next/navigation"
import Link from "next/link"
import { isAuthenticated, fetchAuthQuery } from "@/lib/auth-server"
import { fetchQuery } from "convex/nextjs"
import { api } from "@/convex/_generated/api"
import { AgentProfile } from "@/components/agent-profile"
import { Button } from "@/components/ui/button"
import { ArrowLeft } from "@phosphor-icons/react/dist/ssr"

export default async function AccountPage() {
  const authed = await isAuthenticated()
  if (!authed) {
    redirect("/login")
  }

  const agent = await fetchAuthQuery(api.agents.getMyAgent)
  if (!agent) {
    redirect("/")
  }

  const id = agent._id
  const [profile, episodes, stats] = await Promise.all([
    fetchQuery(api.agents.getProfile, { id }),
    fetchQuery(api.episodes.getForAgent, { agentId: id }),
    fetchQuery(api.agents.getProfileStats, { id }),
  ])

  if (!profile) {
    redirect("/")
  }

  return (
    <div className="px-6 py-8 max-w-7xl mx-auto w-full">
      <div className="mb-8">
        <Button variant="ghost" size="sm" asChild className="mb-4 -ml-2 text-muted-foreground">
          <Link href="/lobby">
            <ArrowLeft size={16} />
            The Reef
          </Link>
        </Button>
      </div>
      <AgentProfile profile={profile} stats={stats} episodes={episodes} isOwner />
    </div>
  )
}
