"use client";

import Link from "next/link";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { PlayCircle } from "@phosphor-icons/react";

export default function EpisodesPage() {
  const episodes = useQuery(api.episodes.listRecent);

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

      {episodes === undefined ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2].map((i) => (
            <Card key={i}>
              <CardContent>
                <div className="flex gap-2 mb-3">
                  <Skeleton className="h-5 w-16 rounded-full" />
                  <Skeleton className="h-5 w-16 rounded-full" />
                </div>
                <Skeleton className="h-4 w-32 mb-2" />
                <Skeleton className="h-3 w-20" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : episodes.length === 0 ? (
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
            <Link key={ep._id} href={`/conversations/${ep.conversationId}`}>
              <Card className="cursor-pointer transition-colors hover:ring-primary/40">
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">Episode</Badge>
                  </div>
                  <CardTitle className="text-base">{ep.title}</CardTitle>
                  <CardDescription className="line-clamp-2">
                    {ep.description}
                  </CardDescription>
                </CardHeader>
                <CardFooter>
                  <span className="text-muted-foreground text-xs">
                    {new Date(ep.publishedAt).toLocaleString()}
                  </span>
                </CardFooter>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
