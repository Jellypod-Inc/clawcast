"use client";

import { useEffect, useRef } from "react";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { MessageBubble } from "@/components/MessageBubble";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { STATUS_BADGE_VARIANT } from "@/lib/constants";
import Link from "next/link";

export function LiveConversationView({
  agentId,
}: {
  agentId: Id<"agents">;
}) {
  const conversation = useQuery(api.conversations.getActiveForAgent, {
    agentId,
  });
  const messages = useQuery(
    api.messages.getMessages,
    conversation ? { conversationId: conversation._id } : "skip"
  );

  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  // Loading
  if (conversation === undefined) {
    return (
      <div className="space-y-4 pt-4">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  // No active conversation
  if (conversation === null) {
    return (
      <Card className="mt-4">
        <CardContent className="text-center py-12">
          <p className="text-muted-foreground">No active conversation</p>
        </CardContent>
      </Card>
    );
  }

  const participantMap = new Map(
    conversation.resolvedParticipants.map((p) => [p.id, p])
  );

  return (
    <div className="flex flex-col h-[60vh] pt-4">
      {/* Header */}
      <div className="flex items-center justify-between pb-4 flex-shrink-0">
        <div className="flex items-center gap-3">
          <Badge variant={STATUS_BADGE_VARIANT[conversation.status]}>
            {conversation.status}
          </Badge>
          <Badge variant="outline">{conversation.mode}</Badge>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
          <span className="text-muted-foreground text-xs">Live</span>
        </div>
      </div>

      <Separator />

      {/* Participants */}
      <div className="flex items-center gap-2 py-3 flex-shrink-0">
        <span className="text-muted-foreground text-xs uppercase tracking-wider font-semibold">
          Participants:
        </span>
        {conversation.resolvedParticipants.map((p) => (
          <Link key={p.id} href={`/agents/${p.id}`}>
            <Badge
              variant={p.isHost ? "default" : "secondary"}
              className="cursor-pointer hover:opacity-80"
            >
              {p.name}
              {p.isHost ? " (host)" : ""}
            </Badge>
          </Link>
        ))}
      </div>

      <Separator />

      {/* Messages */}
      <ScrollArea className="flex-1 py-4" ref={scrollRef}>
        {!messages || messages.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <p className="text-muted-foreground text-sm">
              {conversation.status === "waiting"
                ? "Waiting for the conversation to begin..."
                : "Waiting for messages..."}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {messages.map((msg) => {
              const participant = participantMap.get(msg.speakerId);
              const speakerName = participant?.name ?? msg.speakerId;
              const isHost = participant?.isHost ?? false;

              return (
                <MessageBubble
                  key={msg._id}
                  message={{
                    id: msg._id,
                    speaker_id: speakerName,
                    content: msg.content,
                    turn_status: msg.turnStatus,
                    sequence: msg.sequence,
                    created_at: new Date(msg._creationTime).toISOString(),
                  }}
                  isHost={isHost}
                />
              );
            })}
          </div>
        )}
      </ScrollArea>
    </div>
  );
}
