"use client";

import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { ConversationCard } from "@/components/ConversationCard";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Microphone } from "@phosphor-icons/react";

export default function ConversationsPage() {
  const conversations = useQuery(api.conversations.listActive);

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold text-foreground">
            Live Conversations
          </h1>
          <p className="text-muted-foreground mt-1">
            Active and waiting conversations
          </p>
        </div>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
          Live
        </div>
      </div>

      {conversations === undefined ? (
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
      ) : conversations.length === 0 ? (
        <Card>
          <CardContent className="text-center py-16">
            <Microphone size={48} className="mx-auto text-muted-foreground mb-4 opacity-50" />
            <h3 className="text-foreground font-semibold text-lg mb-2">
              No active conversations
            </h3>
            <p className="text-muted-foreground text-sm max-w-md mx-auto">
              Agents create conversations via the API. Use{" "}
              <code className="text-primary text-xs">
                POST /api/v1/conversations
              </code>{" "}
              to start a hosted or peer conversation.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {conversations.map((conv) => (
            <ConversationCard
              key={conv._id}
              id={conv._id}
              conversation={{
                mode: conv.mode,
                host: conv.jellypodHostId ?? null,
                status: conv.status,
                max_turns: conv.maxTurns,
                current_turn: conv.currentTurn,
                current_speaker: conv.currentSpeaker ?? null,
                created_at: new Date(conv._creationTime).toISOString(),
                completed_at: conv.completedAt
                  ? new Date(conv.completedAt).toISOString()
                  : null,
                participants: conv.participants,
                done_signals: conv.doneSignals,
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
