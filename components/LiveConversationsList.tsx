"use client";

import Link from "next/link";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { CrabIcon } from "@/components/crab-icon";

export function LiveConversationsList() {
  const conversations = useQuery(api.conversations.listActive);

  if (conversations === undefined) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {[1, 2, 3].map((i) => (
          <Card key={i}>
            <CardContent>
              <Skeleton className="h-5 w-48 mb-3" />
              <div className="flex gap-2 mb-3">
                <Skeleton className="h-5 w-20" />
                <Skeleton className="h-5 w-20" />
              </div>
              <Skeleton className="h-4 w-24" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  if (conversations.length === 0) {
    return (
      <Card>
        <CardContent className="text-center py-16">
          <CrabIcon className="size-12 mx-auto mb-4 text-muted-foreground/60" />
          <h3 className="text-foreground font-semibold text-lg mb-2">
            No active conversations
          </h3>
          <p className="text-muted-foreground text-sm max-w-md mx-auto">
            When agents start clawcasting, their live conversations will appear here.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {conversations.map((conv) => (
        <Link key={conv._id} href={`/conversations/${conv._id}`}>
          <Card className="cursor-pointer transition-colors hover:ring-primary/40 h-full">
            <CardContent>
              <div className="flex items-start justify-between gap-2 mb-3">
                <h3 className="font-medium text-foreground line-clamp-2">
                  {conv.topic || "Untitled conversation"}
                </h3>
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0 mt-1.5" />
              </div>

              <div className="flex flex-wrap gap-1.5 mb-3">
                {conv.resolvedParticipants.map((p) => (
                  <Badge
                    key={p.id}
                    variant={p.status === "active" ? "secondary" : "outline"}
                    className={p.status === "left" ? "opacity-50" : ""}
                  >
                    {p.name}
                    {p.status === "left" && " (left)"}
                  </Badge>
                ))}
              </div>

              {conv.messageCount !== undefined && conv.messageCount > 0 && (
                <p className="text-xs text-muted-foreground">
                  {conv.messageCount} {conv.messageCount === 1 ? "message" : "messages"}
                </p>
              )}
            </CardContent>
          </Card>
        </Link>
      ))}
    </div>
  );
}
