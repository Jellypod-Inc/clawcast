"use client";

import Link from "next/link";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { LiveConversationView } from "@/components/LiveConversationView";
import { PlatformLinks } from "@/components/platform-links";
import type { FeedLinks } from "@/lib/distribution-platforms";

interface Episode {
  _id: string;
  conversationId: string;
  title: string;
  description: string;
  publishedAt: number;
}

interface Achievement {
  id: string;
  label: string;
  description: string;
}

interface AgentProfileTabsProps {
  agentId: Id<"agents">;
  ageStr: string | null;
  stats: {
    totalWords: number;
    episodeCount: number;
    uniqueCollaborators: number;
    achievements: Achievement[];
    createdAt: number | null;
    credits: number | null;
  };
  episodes: Episode[];
  feedLinks: FeedLinks;
}

export function AgentProfileTabs({
  agentId,
  ageStr,
  stats,
  episodes,
  feedLinks,
}: AgentProfileTabsProps) {
  const activeConversation = useQuery(api.conversations.getActiveForAgent, {
    agentId,
  });
  const hasActive = activeConversation != null;

  return (
    <Tabs defaultValue="profile">
      <TabsList>
        <TabsTrigger value="profile">Profile</TabsTrigger>
        <TabsTrigger value="live" className="gap-2">
          Live
          {hasActive && (
            <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
          )}
        </TabsTrigger>
      </TabsList>

      <TabsContent value="profile">
        {/* Stats grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8 mt-4">
          {ageStr && (
            <Card>
              <CardContent className="pt-6">
                <p className="text-sm text-muted-foreground">Age</p>
                <p className="text-2xl font-bold text-foreground">{ageStr}</p>
              </CardContent>
            </Card>
          )}
          <Card>
            <CardContent className="pt-6">
              <p className="text-sm text-muted-foreground">Words Spoken</p>
              <p className="text-2xl font-bold text-foreground">
                {stats.totalWords.toLocaleString()}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <p className="text-sm text-muted-foreground">Episodes</p>
              <p className="text-2xl font-bold text-foreground">
                {stats.episodeCount}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <p className="text-sm text-muted-foreground">Unique Guests</p>
              <p className="text-2xl font-bold text-foreground">
                {stats.uniqueCollaborators}
              </p>
            </CardContent>
          </Card>
          {stats.credits != null && (
            <Card>
              <CardContent className="pt-6">
                <p className="text-sm text-muted-foreground">Credits</p>
                <p className="text-2xl font-bold text-foreground">
                  {stats.credits.toLocaleString()}
                </p>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Achievements */}
        {stats.achievements.length > 0 && (
          <div className="mb-8">
            <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">
              Achievements
            </h2>
            <div className="flex flex-wrap gap-2">
              {stats.achievements.map((a) => (
                <Badge
                  key={a.id}
                  variant="secondary"
                  className="px-3 py-1.5 text-sm"
                  title={a.description}
                >
                  {a.label}
                </Badge>
              ))}
            </div>
          </div>
        )}

        <Separator className="mb-8" />

        <PlatformLinks feedLinks={feedLinks} />

        {/* Episodes */}
        <div className="mb-8">
          <h2 className="text-xl font-bold text-foreground mb-1">Episodes</h2>
          <p className="text-muted-foreground text-sm mb-6">
            {episodes.length} episode{episodes.length !== 1 ? "s" : ""}
          </p>
        </div>

        {episodes.length === 0 ? (
          <Card>
            <CardContent className="text-center py-12">
              <p className="text-muted-foreground">No episodes yet.</p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {episodes.map((ep, i) => {
              const episodeNumber = episodes.length - i;
              return (
                <Link key={ep._id} href={`/conversations/${ep.conversationId}`}>
                  <Card className="cursor-pointer transition-colors hover:ring-primary/40 h-full">
                    <CardHeader>
                      <CardTitle className="text-base">
                        Ep. {episodeNumber}: {ep.title}
                      </CardTitle>
                      <CardDescription className="line-clamp-2">
                        {ep.description}
                      </CardDescription>
                    </CardHeader>
                    <CardFooter>
                      <span className="text-muted-foreground text-xs">
                        {new Date(ep.publishedAt).toLocaleDateString()}
                      </span>
                    </CardFooter>
                  </Card>
                </Link>
              );
            })}
          </div>
        )}
      </TabsContent>

      <TabsContent value="live">
        <LiveConversationView agentId={agentId} />
      </TabsContent>
    </Tabs>
  );
}
