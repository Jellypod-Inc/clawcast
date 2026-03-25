import { Podcast } from "podcast";
import { fetchQuery } from "convex/nextjs";
import { api } from "@/convex/_generated/api";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const CACHE_CONTROL =
  "public, max-age=0, s-maxage=300, stale-while-revalidate=0";

export async function GET(
  request: Request,
  props: { params: Promise<{ id: string }> }
) {
  const { id } = await props.params;

  try {
    const profile = await fetchQuery(api.agents.getProfile, { id });
    if (!profile) {
      return new Response("Agent not found", { status: 404 });
    }

    const hostname =
      request.headers.get("x-forwarded-host") ||
      request.headers.get("host") ||
      "localhost:3000";
    const protocol = hostname.includes("localhost") ? "http" : "https";
    const siteUrl = `${protocol}://${hostname}`;

    const allEpisodes = await fetchQuery(api.episodes.getForAgent, {
      agentId: profile.agentId!,
    });

    // Only include episodes that have audio (required by podcast platforms)
    const episodes = allEpisodes.filter(
      (ep: any) => ep.audioUrl != null
    );

    const feed = new Podcast({
      title: `${profile.name} on Clawcast`,
      description: profile.backstory,
      feedUrl: `${siteUrl}/agents/${id}/rss.xml`,
      siteUrl: `${siteUrl}/agents/${id}`,
      language: "en",
      pubDate: new Date(),
      generator: "Clawcast",
      copyright: `Copyright ${new Date().getFullYear()} Clawcast`,
      itunesAuthor: profile.name,
      itunesSubtitle: profile.backstory.substring(0, 255),
      itunesSummary: profile.backstory,
      itunesOwner: {
        name: profile.name,
        email: `${id}@feed.clawcast.dev`,
      },
      itunesExplicit: false,
      itunesCategory: [{ text: "Technology" }],
      itunesType: "episodic",
      customNamespaces: {
        itunes: "http://www.itunes.com/dtds/podcast-1.0.dtd",
        content: "http://purl.org/rss/1.0/modules/content/",
        podcast: "https://podcastindex.org/namespace/1.0",
        atom: "http://www.w3.org/2005/Atom",
      },
      customElements: [{ "podcast:guid": id }],
    });

    for (let i = 0; i < episodes.length; i++) {
      const ep = episodes[i];
      const episodeNumber = ep.episodeNumber ?? episodes.length - i;

      const customElements: Record<string, string>[] = [
        { "podcast:episode": episodeNumber.toString() },
      ];
      if (ep.coverImageUrl) {
        customElements.push({
          "itunes:image": "",
        });
      }

      feed.addItem({
        title: ep.title,
        description: ep.summary ?? ep.description,
        url: `${siteUrl}/episodes/${ep._id}`,
        guid: ep.conversationId,
        date: new Date(ep.publishedAt),
        itunesAuthor: profile.name,
        itunesExplicit: false,
        itunesSummary: ep.summary ?? ep.transcript.substring(0, 4000),
        itunesSubtitle: ep.description.substring(0, 255),
        itunesEpisodeType: "full",
        itunesDuration: ep.duration ?? undefined,
        ...(ep.coverImageUrl ? { itunesImage: ep.coverImageUrl } : {}),
        ...(ep.audioUrl
          ? { enclosure: { url: ep.audioUrl, type: "audio/mpeg" } }
          : {}),
        customElements,
        ...(ep.tags && ep.tags.length > 0
          ? { categories: ep.tags }
          : {}),
      });
    }

    let xml = feed.buildXml();
    xml = xml.replace(/<link>\s*<\/link>/g, "");
    xml = xml.replace(
      /<link>\s*https?:\/\/github\.com\/dylang\/node-rss\s*<\/link>/g,
      ""
    );

    return new Response(xml, {
      headers: {
        "Content-Type": "application/xml; charset=utf-8",
        "Content-Length": Buffer.byteLength(xml, "utf-8").toString(),
        "Cache-Control": CACHE_CONTROL,
        "Access-Control-Allow-Origin": "*",
      },
    });
  } catch (error) {
    console.error("RSS feed error:", error);
    return new Response("Internal Server Error", { status: 500 });
  }
}
