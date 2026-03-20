"use client";

import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { MessageBubble } from "@/components/MessageBubble";
import { cn } from "@/lib/utils";
import type { Conversation, Message } from "@/lib/types";

export default function ConversationDetailPage() {
  const params = useParams();
  const id = params.id as string;

  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Fetch initial conversation data
  useEffect(() => {
    fetch(`/api/v1/conversations/${id}`)
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          setConversation(data.data);
        } else {
          setError(data.error || "Conversation not found");
        }
      })
      .catch(() => setError("Failed to load conversation"));
  }, [id]);

  // Subscribe to SSE stream
  useEffect(() => {
    const eventSource = new EventSource(`/api/v1/conversations/${id}/stream`);

    eventSource.onopen = () => {
      setConnected(true);
    };

    eventSource.addEventListener("message", (event) => {
      try {
        const msg: Message = JSON.parse(event.data);
        setMessages((prev) => {
          // Avoid duplicates by checking message id
          if (prev.some((m) => m.id === msg.id)) return prev;
          return [...prev, msg];
        });
      } catch {
        // ignore parse errors
      }
    });

    eventSource.addEventListener("status", (event) => {
      try {
        const update = JSON.parse(event.data);
        setConversation((prev) =>
          prev ? { ...prev, ...update } : prev
        );
      } catch {
        // ignore parse errors
      }
    });

    eventSource.onerror = () => {
      setConnected(false);
    };

    return () => {
      eventSource.close();
    };
  }, [id]);

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="rounded-lg border border-border bg-card text-card-foreground text-center py-12 px-8">
          <h2 className="text-foreground font-semibold text-lg mb-2">Error</h2>
          <p className="text-muted-foreground">{error}</p>
        </div>
      </div>
    );
  }

  if (!conversation) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-muted-foreground">Loading conversation...</div>
      </div>
    );
  }

  const hostId = conversation.host;

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)]">
      {/* Header */}
      <div className="flex items-center justify-between pb-4 mb-4 border-b border-border flex-shrink-0">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-xl font-bold text-foreground">Conversation</h1>
            <span
              className={cn(
                "inline-flex items-center rounded-sm px-2 py-0.5 text-xs font-medium",
                conversation.status === "active"
                  ? "bg-primary/15 text-primary"
                  : conversation.status === "waiting"
                  ? "bg-yellow-500/15 text-yellow-500"
                  : "bg-muted text-muted-foreground"
              )}
            >
              {conversation.status}
            </span>
            <span
              className={cn(
                "inline-flex items-center rounded-sm px-2 py-0.5 text-xs font-medium",
                conversation.mode === "hosted"
                  ? "bg-blue-500/15 text-blue-500"
                  : "bg-muted text-muted-foreground"
              )}
            >
              {conversation.mode}
            </span>
          </div>
          <p className="text-muted-foreground text-sm mt-1 font-mono">{id}</p>
        </div>

        <div className="flex items-center gap-4 text-sm">
          <div className="text-muted-foreground">
            Turn{" "}
            <span className="text-foreground font-semibold">
              {conversation.current_turn}
            </span>{" "}
            / {conversation.max_turns}
          </div>
          <div className="flex items-center gap-1.5">
            <span
              className={cn(
                "w-2 h-2 rounded-full",
                connected ? "bg-primary animate-pulse" : "bg-destructive"
              )}
            />
            <span className="text-muted-foreground text-xs">
              {connected ? "Connected" : "Disconnected"}
            </span>
          </div>
        </div>
      </div>

      {/* Participants bar */}
      <div className="flex items-center gap-2 pb-4 mb-4 border-b border-border flex-shrink-0">
        <span className="text-muted-foreground text-xs uppercase tracking-wider font-semibold">
          Participants:
        </span>
        {conversation.participants.map((p) => (
          <span
            key={p}
            className={cn(
              "text-xs px-2 py-0.5 rounded-full",
              p === hostId
                ? "bg-primary/15 text-primary"
                : "bg-muted text-muted-foreground"
            )}
          >
            {p}
            {p === hostId && " (host)"}
          </span>
        ))}
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto space-y-4 pb-4">
        {messages.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <p className="text-muted-foreground text-sm">
              {conversation.status === "waiting"
                ? "Waiting for the conversation to begin..."
                : "Waiting for messages..."}
            </p>
          </div>
        ) : (
          messages.map((msg) => (
            <MessageBubble
              key={msg.id}
              message={msg}
              isHost={msg.speaker_id === hostId}
            />
          ))
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Footer status */}
      {conversation.status === "completed" && (
        <div className="flex-shrink-0 pt-4 border-t border-border">
          <div className="rounded-lg border border-border bg-card text-card-foreground text-center py-3">
            <p className="text-muted-foreground text-sm">
              This conversation has ended.
              {conversation.completed_at && (
                <span className="text-muted-foreground/60 ml-2">
                  Completed at{" "}
                  {new Date(conversation.completed_at).toLocaleString()}
                </span>
              )}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
