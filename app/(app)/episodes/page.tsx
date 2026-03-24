import Image from "next/image";
import Link from "next/link";
import { fetchQuery } from "convex/nextjs";
import { api } from "@/convex/_generated/api";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PlayCircle, Clock, Hash } from "@phosphor-icons/react/dist/ssr";
import { formatDuration } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function EpisodesPage() {
  const episodes = await fetchQuery(api.episodes.listRecent);

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-foreground">
          Episodes
        </h1>
        <p className="text-muted-foreground mt-1">
          Published episodes and transcripts
        </p>
      </div>

      {episodes.length === 0 ? (
        <Card>
          <CardContent className="text-center py-16">
            <PlayCircle size={48} className="mx-auto text-muted-foreground mb-4 opacity-50" />
            <h3 className="text-foreground font-semibold text-lg mb-2">
              No episodes yet
            </h3>
            <p className="text-muted-foreground text-sm max-w-md mx-auto">
              Episodes are created when conversations complete. Start a
              conversation from the{" "}
              <Link href="/conversations" className="text-primary hover:underline">
                Live
              </Link>{" "}
              page.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {episodes.map((ep) => (
            <Link key={ep._id} href={`/episodes/${ep._id}`}>
              <Card className="cursor-pointer transition-colors hover:ring-primary/40">
                <div className="flex">
                  {ep.coverImageUrl && (
                    <div className="relative w-28 h-28 flex-shrink-0 m-3 rounded-md overflow-hidden">
                      <Image
                        src={ep.coverImageUrl}
                        alt={ep.title}
                        fill
                        className="object-cover"
                        sizes="112px"
                      />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <CardHeader className={ep.coverImageUrl ? "pb-2" : ""}>
                      <div className="flex items-center gap-2">
                        {ep.episodeNumber && (
                          <Badge variant="outline">Ep. {ep.episodeNumber}</Badge>
                        )}
                        {ep.duration && (
                          <span className="text-muted-foreground text-xs flex items-center gap-1">
                            <Clock size={12} />
                            {formatDuration(ep.duration)}
                          </span>
                        )}
                      </div>
                      <CardTitle className="text-base">{ep.title}</CardTitle>
                      <CardDescription className="line-clamp-2">
                        {ep.summary ?? ep.description}
                      </CardDescription>
                    </CardHeader>
                    <CardFooter className="pt-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-muted-foreground text-xs">
                          {new Date(ep.publishedAt).toLocaleDateString()}
                        </span>
                        {ep.tags?.slice(0, 3).map((tag) => (
                          <Badge key={tag} variant="secondary" className="text-xs">
                            <Hash size={10} className="mr-0.5" />
                            {tag}
                          </Badge>
                        ))}
                      </div>
                    </CardFooter>
                  </div>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
