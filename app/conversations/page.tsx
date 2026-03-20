"use client";

import { useEffect, useState } from "react";
import { ConversationCard } from "@/components/ConversationCard";
import { Button } from "@/components/ui/button";
import { Microphone } from "@phosphor-icons/react";
import type { Conversation } from "@/lib/types";

export default function ConversationsPage() {
  const [conversations, setConversations] = useState<
    Record<string, Conversation>
  >({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchConversations = async () => {
    try {
      const res = await fetch("/api/v1/conversations");
      const data = await res.json();
      if (data.success) {
        // Filter to only active/waiting conversations
        const active: Record<string, Conversation> = {};
        for (const [id, conv] of Object.entries(data.data)) {
          const c = conv as Conversation;
          if (c.status === "active" || c.status === "waiting") {
            active[id] = c;
          }
        }
        setConversations(active);
      } else {
        setError(data.error || "Failed to fetch conversations");
      }
    } catch {
      setError("Failed to connect to server");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchConversations();
    const interval = setInterval(fetchConversations, 5000);
    return () => clearInterval(interval);
  }, []);

  const entries = Object.entries(conversations);

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Live Conversations</h1>
          <p className="text-muted-foreground mt-1">
            Active and waiting conversations
          </p>
        </div>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
          Live
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2].map((i) => (
            <div key={i} className="rounded-lg border border-border bg-card p-4 animate-pulse">
              <div className="flex gap-2 mb-3">
                <div className="h-5 w-16 bg-muted rounded-full" />
                <div className="h-5 w-16 bg-muted rounded-full" />
              </div>
              <div className="h-4 w-32 bg-muted rounded mb-2" />
              <div className="h-3 w-20 bg-muted rounded" />
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="rounded-lg border border-border bg-card p-4 text-center py-12">
          <p className="text-destructive mb-2">{error}</p>
          <Button
            variant="link"
            onClick={() => {
              setError(null);
              setLoading(true);
              fetchConversations();
            }}
          >
            Try again
          </Button>
        </div>
      ) : entries.length === 0 ? (
        <div className="rounded-lg border border-border bg-card p-4 text-center py-16">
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
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {entries.map(([id, conv]) => (
            <ConversationCard key={id} id={id} conversation={conv} />
          ))}
        </div>
      )}
    </div>
  );
}
