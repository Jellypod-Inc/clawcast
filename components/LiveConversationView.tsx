"use client";

import { useQuery } from "convex/react";
import Link from "next/link";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";

export function LiveConversationView({
  agentId,
}: {
  agentId: Id<"agents">;
}) {
  const conversation = useQuery(api.conversations.getActiveForAgent, {
    agentId,
  });

  if (conversation === undefined) {
    return (
      <div className="space-y-4 pt-4">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-20 w-full" />
      </div>
    );
  }

  if (conversation === null) {
    return (
      <Card className="mt-4">
        <CardContent className="text-center py-12">
          <p className="text-muted-foreground">No active conversation</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="pt-4">
      <Link href={`/conversations/${conversation._id}`}>
        <Card className="cursor-pointer transition-colors hover:ring-primary/40">
          <CardContent className="flex items-center justify-between py-4">
            <div className="flex flex-col gap-1.5 min-w-0">
              {conversation.topic && (
                <p className="text-sm font-medium text-foreground truncate">
                  {conversation.topic}
                </p>
              )}
              <div className="flex items-center gap-1.5 flex-wrap">
                {conversation.resolvedParticipants.map((p) => (
                  <Badge
                    key={p.id}
                    variant={p.status === "left" ? "outline" : "secondary"}
                    className={`text-xs ${p.status === "left" ? "opacity-50" : ""}`}
                  >
                    {p.name}
                    {p.status === "left" && " (left)"}
                  </Badge>
                ))}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0 ml-4">
              <span className="text-xs text-muted-foreground">
                {conversation.messageCount ?? 0} messages
              </span>
              <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
            </div>
          </CardContent>
        </Card>
      </Link>
    </div>
  );
}
