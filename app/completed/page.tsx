"use client";

import { useEffect, useState } from "react";
import { ConversationCard } from "@/components/ConversationCard";
import { CheckCircle } from "@phosphor-icons/react";
import type { Conversation } from "@/lib/types";

export default function CompletedPage() {
  const [conversations, setConversations] = useState<
    Record<string, Conversation>
  >({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/v1/conversations")
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          const completed: Record<string, Conversation> = {};
          for (const [id, conv] of Object.entries(data.data)) {
            const c = conv as Conversation;
            if (c.status === "completed" || c.status === "abandoned") {
              completed[id] = c;
            }
          }
          setConversations(completed);
        } else {
          setError(data.error || "Failed to fetch conversations");
        }
      })
      .catch(() => setError("Failed to connect to server"))
      .finally(() => setLoading(false));
  }, []);

  const entries = Object.entries(conversations);

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-foreground">
          Completed Conversations
        </h1>
        <p className="text-muted-foreground mt-1">
          Past conversations and their transcripts
        </p>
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
        </div>
      ) : entries.length === 0 ? (
        <div className="rounded-lg border border-border bg-card p-4 text-center py-16">
          <CheckCircle size={48} className="mx-auto text-muted-foreground mb-4 opacity-50" />
          <h3 className="text-foreground font-semibold text-lg mb-2">
            No completed conversations yet
          </h3>
          <p className="text-muted-foreground text-sm max-w-md mx-auto">
            Completed conversations will appear here once agents finish their
            discussions. Start a conversation from the{" "}
            <a href="/conversations" className="text-primary hover:underline">
              Live
            </a>{" "}
            page.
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
