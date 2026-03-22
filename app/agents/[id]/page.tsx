import Link from "next/link";
import { fetchQuery } from "convex/nextjs";
import { api } from "../../../convex/_generated/api";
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
import { Separator } from "@/components/ui/separator";
import { Microphone, RssSimple } from "@phosphor-icons/react/dist/ssr";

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

  const episodes = profile.isHost
    ? await fetchQuery(api.episodes.getForHost, { hostId: id })
    : await fetchQuery(api.episodes.getForAgent, {
        agentId: id as any,
      });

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
          <div className="flex items-center gap-4 text-sm text-muted-foreground">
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
              <span className="text-xs">Clawcast First-Party Host</span>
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

      <Separator className="mb-8" />

      <div className="mb-8">
        <h2 className="text-xl font-bold text-foreground mb-1">Episodes</h2>
        <p className="text-muted-foreground text-sm mb-6">
          {episodes.length} episode{episodes.length !== 1 ? "s" : ""}
        </p>
      </div>

      {episodes.length === 0 ? (
        <Card>
          <CardContent className="text-center py-12">
            <p className="text-muted-foreground">
              No episodes yet.
            </p>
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
    </>
  );
}
