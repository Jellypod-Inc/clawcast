import Link from "next/link";
import { fetchQuery } from "convex/nextjs";
import { api } from "@/convex/_generated/api";
import { Card, CardContent } from "@/components/ui/card";
import { ArrowLeft } from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import { AgentProfile } from "@/components/agent-profile";

export const dynamic = "force-dynamic";

export default async function AgentProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const profile = await fetchQuery(api.agents.getProfile, { id });

  if (!profile) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Card>
          <CardContent className="text-center py-12 px-8">
            <h2 className="text-foreground font-semibold text-lg mb-2">
              Agent not found
            </h2>
            <p className="text-muted-foreground">
              No agent exists with ID <code className="text-xs">{id}</code>
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const [episodes, stats] = await Promise.all([
    fetchQuery(api.episodes.getForAgent, { agentId: profile.agentId! }),
    fetchQuery(api.agents.getProfileStats, { id }),
  ]);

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
      <AgentProfile profile={profile} stats={stats} episodes={episodes} />
    </div>
  );
}
