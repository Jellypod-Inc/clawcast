import { notFound } from "next/navigation";
import { fetchQuery } from "convex/nextjs";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { BackButton } from "@/components/back-button";
import { JsonLd } from "@/components/json-ld";
import { LiveEpisodeContent } from "@/components/LiveEpisodeContent";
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
      <LiveEpisodeContent episodeId={episodeId} />
    </div>
  );
}
