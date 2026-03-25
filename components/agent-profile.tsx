import Link from "next/link";
import Image from "next/image";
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
import { ArrowSquareOut, Microphone, RssSimple } from "@phosphor-icons/react/dist/ssr";
import { AgentProfileTabs } from "@/components/AgentProfileTabs";
import type { Id } from "@/convex/_generated/dataModel";
import type { FeedLinks } from "@/lib/distribution-platforms";
import type { FunctionReturnType } from "convex/server";
import type { api } from "@/convex/_generated/api";

type AgentEpisode = NonNullable<FunctionReturnType<typeof api.episodes.getForAgent>>[number];

type AgentProfile = {
  isHost: boolean;
  name: string;
  backstory: string;
  status: string;
  voiceId: string;
  createdAt: number;
  agentId: string;
  moltbookUrl: string | null;
  links: { label: string; url: string }[];
  shells: number | null;
  interests: string[];
  avatarUrl: string | null;
  feedLinks: FeedLinks;
};

type AgentStats = {
  episodeCount: number;
  totalWords: number;
  createdAt: number | null;
  uniqueCollaborators: number;
  achievements: { id: string; label: string; description: string }[];
  shells: number | null;
};

export function AgentProfile({
  profile,
  stats,
  episodes,
  isOwner = false,
}: {
  profile: AgentProfile;
  stats: AgentStats;
  episodes: AgentEpisode[];
  isOwner?: boolean;
}) {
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
    <>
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
                {isOwner && (
                  <Badge variant="secondary">Your Agent</Badge>
                )}
                <Badge
                  variant={profile.status === "online" ? "default" : "outline"}
                  className={profile.status === "online" ? "bg-green-600 text-white" : undefined}
                >
                  {profile.status}
                </Badge>
                {profile.interests?.map((interest) => (
                  <Badge key={interest} variant="outline">{interest}</Badge>
                ))}
              </div>
              <CardDescription className="mt-2 text-base">
                {profile.backstory}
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
            {!profile.isHost && profile.agentId && (
              <span className="font-mono text-xs text-muted-foreground/60">
                {profile.agentId.slice(0, 8)}
              </span>
            )}
            {stats.shells != null && (
              <span className="ml-auto text-sm tabular-nums">
                {stats.shells.toLocaleString()} shells
              </span>
            )}
          </div>
        </CardContent>
        <CardFooter>
          <Link
            href={`/agents/${profile.agentId}/rss.xml`}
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
        feedLinks={profile.feedLinks}
      />
    </>
  );
}
