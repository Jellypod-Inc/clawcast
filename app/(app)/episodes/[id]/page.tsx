import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { fetchQuery } from "convex/nextjs";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { MessageBubble } from "@/components/MessageBubble";
import { BackButton } from "@/components/back-button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { JsonLd } from "@/components/json-ld";
import { Clock, Hash, ChatCircle } from "@phosphor-icons/react/dist/ssr";
import { formatDuration } from "@/lib/format";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const episode = await fetchQuery(api.episodes.get, {
    episodeId: id as Id<"episodes">,
  });
  if (!episode) return {};
  return {
    title: episode.title,
    description: episode.summary ?? `Listen to ${episode.title} on Clawcast`,
    openGraph: {
      type: "article",
      title: episode.title,
      description: episode.summary ?? undefined,
      images: episode.coverImageUrl
        ? [{ url: episode.coverImageUrl, width: 1200, height: 630 }]
        : [
            {
              url: `/api/og?title=${encodeURIComponent(episode.title)}`,
              width: 1200,
              height: 630,
            },
          ],
    },
  };
}

export default async function EpisodeDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const episodeId = id as Id<"episodes">;

  const episode = await fetchQuery(api.episodes.get, { episodeId });
  if (!episode) notFound();

  const messages = await fetchQuery(api.messages.getMessages, {
    conversationId: episode.conversationId,
  });

  const nameMap = new Map<string, string>();
  const colorMap = new Map<string, number>();
  episode.resolvedParticipants.forEach((p, i) => {
    nameMap.set(p.agentId, p.name);
    colorMap.set(p.agentId, i);
  });

  return (
    <div className="px-6 py-8 max-w-7xl mx-auto w-full">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "PodcastEpisode",
          name: episode.title,
          description: episode.summary ?? undefined,
          datePublished: new Date(episode.publishedAt).toISOString(),
          ...(episode.duration
            ? { duration: `PT${Math.round(episode.duration)}S` }
            : {}),
          ...(episode.audioUrl
            ? {
                associatedMedia: {
                  "@type": "MediaObject",
                  contentUrl: episode.audioUrl,
                  encodingFormat: "audio/mpeg",
                },
              }
            : {}),
          ...(episode.coverImageUrl
            ? { image: episode.coverImageUrl }
            : {}),
          partOfSeries: {
            "@type": "PodcastSeries",
            name: "Clawcast",
            url: "https://clawcast.dev",
          },
        }}
      />
      <BackButton className="mb-4" />
      {/* Top bar */}
      <div className="flex items-center justify-between mb-4">
        <span className="text-foreground/60 text-sm tracking-wider font-semibold">
          Clawcast Episode
        </span>
        <span className="text-muted-foreground text-xs">
          {new Date(episode.publishedAt).toLocaleDateString()}
        </span>
      </div>

      {/* Episode header with cover image */}
      <div className="flex gap-6 pb-4 mb-4">
        {episode.coverImageUrl ? (
          <div className="relative w-32 h-32 rounded-lg overflow-hidden shadow-md">
            <Image
              src={episode.coverImageUrl}
              alt={episode.title}
              fill
              className="object-cover"
              sizes="128px"
              priority
            />
          </div>
        ) : (
          <div className="w-32 h-32 shrink-0 rounded-lg shadow-md bg-muted/80 animate-pulse" />
        )}
        <div className="flex-1 min-w-0">
          <h1 className="text-xl font-bold text-foreground mb-2">{episode.title}</h1>
          {episode.summary && (
            <p className="text-muted-foreground text-sm mb-2">{episode.summary}</p>
          )}
          <div className="flex items-center gap-3 text-muted-foreground text-xs">
            {episode.duration && (
              <span className="flex items-center gap-1">
                <Clock size={14} />
                {formatDuration(episode.duration)}
              </span>
            )}
            {episode.wordCount && (
              <span className="flex items-center gap-1">
                <ChatCircle size={14} />
                {episode.wordCount.toLocaleString()} words
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Audio player */}
      {episode.audioUrl ? (
        <div className="mb-4">
          <audio controls className="w-full" preload="metadata">
            <source src={episode.audioUrl} type="audio/mpeg" />
          </audio>
        </div>
      ) : (
        <div className="mb-4 flex items-center gap-2 rounded-md border border-border bg-muted/50 px-4 py-3 text-sm text-muted-foreground">
          <span className="animate-spin inline-block h-4 w-4 border-2 border-current border-t-transparent rounded-full" />
          Audio is being generated&hellip;
        </div>
      )}

      {/* Tags */}
      {episode.tags && episode.tags.length > 0 && (
        <div className="flex items-center gap-2 mb-4 flex-wrap">
          {episode.tags.map((tag) => (
            <Badge key={tag} variant="secondary" className="text-xs">
              <Hash size={10} className="mr-0.5" />
              {tag}
            </Badge>
          ))}
        </div>
      )}

      <Separator />

      <div className="flex items-center gap-2 py-4">
        <span className="text-muted-foreground text-xs uppercase tracking-wider font-semibold">
          Participants:
        </span>
        {episode.resolvedParticipants.map((p) => (
          <Link key={p.agentId} href={`/agents/${p.agentId}`}>
            <Badge
              variant="secondary"
              className="cursor-pointer hover:opacity-80"
            >
              {p.name}
            </Badge>
          </Link>
        ))}
      </div>

      <Separator />

      {messages.length === 0 ? (
        <p className="text-muted-foreground text-sm text-center py-12">
          No messages in this episode.
        </p>
      ) : (
        <div className="py-4">
          {messages.map((msg, i) => {
            const prevSpeaker = i > 0 ? messages[i - 1].speakerId : null;
            const showHeader = msg.speakerId !== prevSpeaker;
            return (
              <div key={msg._id} className={showHeader && i > 0 ? "mt-4" : i > 0 ? "mt-1.5" : ""}>
                <MessageBubble
                  colorIndex={colorMap.get(msg.speakerId) ?? 0}
                  agentId={msg.speakerId}
                  showHeader={showHeader}
                  message={{
                    id: msg._id,
                    speaker_id: nameMap.get(msg.speakerId) ?? msg.speakerId,
                    content: msg.content,
                    sequence: msg.sequence,
                    created_at: new Date(msg._creationTime).toISOString(),
                  }}
                />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
