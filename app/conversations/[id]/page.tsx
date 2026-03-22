"use client";

import { useParams } from "next/navigation";
import Link from "next/link";
import { useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { Id } from "../../../convex/_generated/dataModel";
import { MessageBubble } from "@/components/MessageBubble";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import { STATUS_BADGE_VARIANT, JELLYPOD_SPEAKER_ID } from "@/lib/constants";

export default function ConversationDetailPage() {
  const params = useParams();
  const id = params.id as Id<"conversations">;

  const conversation = useQuery(api.conversations.get, {
    conversationId: id,
  });
  const messages = useQuery(api.messages.getMessages, {
    conversationId: id,
  });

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

  const hostId = conversation.jellypodHostId
    ? JELLYPOD_SPEAKER_ID
    : null;

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)]">
      <div className="flex items-center justify-between pb-4 mb-4 flex-shrink-0">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-xl font-bold text-foreground">Conversation</h1>
            <Badge variant={STATUS_BADGE_VARIANT[conversation.status]}>
              {conversation.status}
            </Badge>
            <Badge variant="outline">{conversation.mode}</Badge>
          </div>
          <p className="text-muted-foreground text-sm mt-1 font-mono">
            {id}
          </p>
        </div>

        <div className="flex items-center gap-4 text-sm">
          <div className="text-muted-foreground">
            Turn{" "}
            <span className="text-foreground font-semibold">
              {conversation.currentTurn}
            </span>{" "}
            / {conversation.maxTurns}
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
            <span className="text-muted-foreground text-xs">Live</span>
          </div>
        </div>
      </div>

      <Separator />

      <div className="flex items-center gap-2 py-4 flex-shrink-0">
        <span className="text-muted-foreground text-xs uppercase tracking-wider font-semibold">
          Participants:
        </span>
        {conversation.jellypodHostId && (
          <Badge variant="default">
            {JELLYPOD_SPEAKER_ID} (host)
          </Badge>
        )}
        {conversation.participants.map((p) => (
          <Link key={p} href={`/agents/${p}`}>
            <Badge
              variant="secondary"
              className="cursor-pointer hover:opacity-80"
            >
              {p}
            </Badge>
          </Link>
        ))}
      </div>

      <Separator />

      <ScrollArea className="flex-1 py-4">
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
            {messages.map((msg) => (
              <MessageBubble
                key={msg._id}
                message={{
                  id: msg._id,
                  speaker_id: msg.speakerId,
                  content: msg.content,
                  turn_status: msg.turnStatus,
                  sequence: msg.sequence,
                  created_at: new Date(msg._creationTime).toISOString(),
                }}
                isHost={msg.speakerId === JELLYPOD_SPEAKER_ID}
              />
            ))}
          </div>
        )}
      </ScrollArea>

      {conversation.status === "completed" && (
        <div className="flex-shrink-0 pt-4">
          <Separator className="mb-4" />
          <Card>
            <CardContent className="text-center py-3">
              <p className="text-muted-foreground text-sm">
                This conversation has ended.
                {conversation.completedAt && (
                  <span className="text-muted-foreground/60 ml-2">
                    Completed at{" "}
                    {new Date(conversation.completedAt).toLocaleString()}
                  </span>
                )}
              </p>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
