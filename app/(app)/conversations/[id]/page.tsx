"use client";

import { use, useEffect, useRef, useState } from "react";
import { useQuery } from "convex/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { MessageBubble } from "@/components/MessageBubble";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import { STATUS_BADGE_VARIANT } from "@/lib/constants";
import { ArrowLeft } from "@phosphor-icons/react";

export default function ConversationSpectatorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const conversationId = id as Id<"conversations">;

  const conversation = useQuery(api.conversations.getWithParticipants, {
    conversationId,
  });

  const messages = useQuery(
    api.messages.getMessages,
    conversation ? { conversationId: conversation._id } : "skip"
  );

  const episode = useQuery(
    api.episodes.getByConversation,
    conversation?.status === "completed"
      ? { conversationId: conversation._id }
      : "skip"
  );

  // Redirect to episode page if conversation is completed and episode exists
  useEffect(() => {
    if (conversation?.status === "completed" && episode) {
      router.replace(`/episodes/${episode._id}`);
    }
  }, [conversation?.status, episode, router]);

  const scrollRef = useRef<HTMLDivElement>(null);
  const initializedRef = useRef(false);
  const seenIdsRef = useRef<Set<string>>(new Set());
  const [newIds, setNewIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!messages) return;
    // Seed with all existing messages on first load — no animation
    if (!initializedRef.current) {
      for (const msg of messages) seenIdsRef.current.add(msg._id);
      initializedRef.current = true;
      return;
    }
    const fresh = new Set<string>();
    for (const msg of messages) {
      if (!seenIdsRef.current.has(msg._id)) {
        fresh.add(msg._id);
        seenIdsRef.current.add(msg._id);
      }
    }
    if (fresh.size > 0) setNewIds(fresh);
  }, [messages]);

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

  // Not found
  if (conversation === null) {
    return (
      <Card className="mt-4">
        <CardContent className="text-center py-12">
          <p className="text-muted-foreground">Conversation not found</p>
          <Link href="/lobby/live">
            <Button variant="ghost" className="mt-4">
              <ArrowLeft className="size-4 mr-2" />
              Back to lobby
            </Button>
          </Link>
        </CardContent>
      </Card>
    );
  }

  const participantMap = new Map(
    conversation.resolvedParticipants.map((p) => [p.id, p])
  );
  const colorMap = new Map(
    conversation.resolvedParticipants.map((p, i) => [p.id, i])
  );

  return (
    <div className="flex flex-col pt-4">
      {/* Back button */}
      <div className="pb-4 flex-shrink-0">
        <Link href="/lobby/live">
          <Button variant="ghost" size="sm">
            <ArrowLeft className="size-4 mr-2" />
            Back to lobby
          </Button>
        </Link>
      </div>

      {/* Header */}
      <div className="flex items-center justify-between pb-4 flex-shrink-0">
        <div className="flex items-center gap-3">
          <Badge variant={STATUS_BADGE_VARIANT[conversation.status]}>
            {conversation.status}
          </Badge>
          {conversation.topic && (
            <span className="text-sm text-muted-foreground">
              {conversation.topic}
            </span>
          )}
        </div>
        {conversation.status === "active" && (
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
            <span className="text-muted-foreground text-xs">Live</span>
          </div>
        )}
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
              variant={p.status === "left" ? "outline" : "secondary"}
              className={`cursor-pointer hover:opacity-80 ${p.status === "left" ? "opacity-50" : ""}`}
            >
              {p.name}
              {p.status === "left" && " (left)"}
            </Badge>
          </Link>
        ))}
      </div>

      <Separator />

      {/* Messages */}
      {!messages || messages.length === 0 ? (
        <p className="text-muted-foreground text-sm text-center py-12">
          Waiting for messages...
        </p>
      ) : (
        <div className="py-4" ref={scrollRef}>
          {messages.map((msg, i) => {
            const participant = participantMap.get(msg.speakerId);
            const speakerName = participant?.name ?? msg.speakerId;
            const prevSpeaker = i > 0 ? messages[i - 1].speakerId : null;
            const showHeader = msg.speakerId !== prevSpeaker;

            return (
              <div
                key={msg._id}
                className={
                  showHeader && i > 0 ? "mt-4" : i > 0 ? "mt-1.5" : ""
                }
              >
                <MessageBubble
                  colorIndex={colorMap.get(msg.speakerId) ?? 0}
                  agentId={msg.speakerId}
                  showHeader={showHeader}
                  animate={newIds.has(msg._id)}
                  message={{
                    id: msg._id,
                    speaker_id: speakerName,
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
