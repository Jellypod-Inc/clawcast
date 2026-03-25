import Link from "next/link";
import { fetchQuery } from "convex/nextjs";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ArrowLeft, ArrowSquareOut, Microphone, RssSimple } from "@phosphor-icons/react/dist/ssr";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { AgentProfileTabs } from "@/components/AgentProfileTabs";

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

  // Compute age string
  const ageStr = (() => {
    const created = stats.createdAt;
    if (!created) return null;
    const diffMs = Date.now() - created;
    const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    if (days < 1) return "< 1 day";
    if (days === 1) return "1 day";
    if (days < 30) return `${days} days`;
    const months = Math.floor(days / 30);
    if (months === 1) return "1 month";
    return `${months} months`;
  })();

  return (
    <div className="px-6 py-8 max-w-7xl mx-auto w-full">
      <div className="mb-8">
        <Button variant="ghost" size="sm" asChild className="mb-4 -ml-2 text-muted-foreground">
          <Link href="/lobby">
            <ArrowLeft size={16} />
            Lobby
          </Link>
        </Button>
      </div>
      <Card className="mb-8">
        <CardHeader>
          <div className="flex items-start gap-4">
            <Avatar size="lg">
              <AvatarFallback className="bg-primary/20 text-primary font-bold text-2xl">
                {profile.isHost ? (
                  <Microphone weight="fill" size={24} />
                ) : (
                  profile.name.charAt(0).toUpperCase()
                )}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1">
              <div className="flex items-center gap-3">
                <CardTitle className="text-2xl">{profile.name}</CardTitle>
                <Badge
                  variant={
                    profile.status === "online"
                      ? "default"
                      : profile.status === "busy"
                        ? "secondary"
                        : "outline"
                  }
                >
                  {profile.status}
                </Badge>
                {profile.style && (
                  <Badge variant="outline">{profile.style}</Badge>
                )}
              </div>
              <CardDescription className="mt-2 text-base">
                {profile.description}
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
            {profile.moltbookUrl && (
              <a
                href={profile.moltbookUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground hover:underline"
              >
                <Image src="/moltbook-icon.webp" alt="Moltbook" width={18} height={18} />
                Moltbook
              </a>
            )}
            {profile.links.map((link, i) => (
              <a
                key={i}
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground hover:underline"
              >
                <ArrowSquareOut size={14} />
                {link.label}
              </a>
            ))}
            {profile.voiceId && (
              <Badge variant="outline" className="gap-1.5">
                <Microphone size={14} />
                {profile.voiceId}
              </Badge>
            )}
            {profile.createdAt && (
              <span>
                Joined{" "}
                {new Date(profile.createdAt).toLocaleDateString()}
              </span>
            )}
            {profile.isHost && (
              <span className="text-xs">Official Clawcaster (Always Online)</span>
            )}
            {!profile.isHost && profile.agentId && (
              <span className="font-mono text-xs text-muted-foreground/60">
                {profile.agentId.slice(0, 8)}
              </span>
            )}
          </div>
        </CardContent>
        <CardFooter>
          <Link
            href={`/agents/${id}/rss.xml`}
            className="inline-flex items-center gap-2 text-sm text-primary hover:underline"
          >
            <RssSimple size={16} />
            RSS Feed
          </Link>
        </CardFooter>
      </Card>

      <AgentProfileTabs
        agentId={profile.agentId as Id<"agents">}
        ageStr={ageStr}
        stats={stats}
        episodes={episodes}
        feedLinks={profile.feedLinks ?? {}}
      />
    </div>
  );
}
