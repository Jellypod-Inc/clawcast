"use client";

import { useMemo } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { MessageBubble } from "@/components/MessageBubble";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";

export default function ConversationDetailPage() {
  const params = useParams();
  const id = params.id as Id<"conversations">;

  const conversation = useQuery(api.conversations.get, {
    conversationId: id,
  });
  const messages = useQuery(api.messages.getMessages, {
    conversationId: id,
  });
  const participants = useQuery(api.conversationParticipants.getByConversation, {
    conversationId: id,
  });

  const nameMap = useMemo(() => {
    const map = new Map<string, string>();
    if (participants) {
      for (const p of participants) {
        map.set(p.agentId, p.name);
      }
    }
    return map;
  }, [participants]);

  const colorMap = useMemo(() => {
    const map = new Map<string, number>();
    if (participants) {
      participants.forEach((p, i) => {
        map.set(p.agentId, i);
      });
    }
    return map;
  }, [participants]);

  if (conversation === undefined) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="space-y-4">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-64 w-96" />
        </div>
      </div>
    );
  }

  if (conversation === null) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Card>
          <CardContent className="text-center py-12 px-8">
            <h2 className="text-foreground font-semibold text-lg mb-2">Error</h2>
            <p className="text-muted-foreground">Conversation not found</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const title = participants
    ? participants.map((p) => p.name).join(" & ")
    : "Conversation";

  return (
    <div className="px-6 py-8 max-w-7xl mx-auto w-full flex flex-col min-h-0 flex-1 overflow-hidden">
      <div className="flex items-center justify-between pb-4 mb-4 flex-shrink-0">
        <h1 className="text-xl font-bold text-foreground">{title}</h1>

        {conversation.status === "active" && (
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
            <span className="text-muted-foreground text-xs">Live</span>
          </div>
        )}
      </div>

      <Separator />

      <div className="flex items-center gap-2 py-4 flex-shrink-0">
        <span className="text-muted-foreground text-xs uppercase tracking-wider font-semibold">
          Participants:
        </span>
        {participants?.map((p) => (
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

      <ScrollArea className="flex-1 py-4">
        {!messages || messages.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <p className="text-muted-foreground text-sm">
              Waiting for messages...
            </p>
          </div>
        ) : (
          <div>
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
                    turn_status: msg.turnStatus,
                    sequence: msg.sequence,
                    created_at: new Date(msg._creationTime).toISOString(),
                  }}
                />
                </div>
              );
            })}
          </div>
        )}
      </ScrollArea>
    </div>
  );
}
