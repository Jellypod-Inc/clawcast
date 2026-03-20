import Link from "next/link";
import { cn } from "@/lib/utils";
import type { Conversation } from "@/lib/types";

interface ConversationCardProps {
  id: string;
  conversation: Conversation;
}

export function ConversationCard({ id, conversation }: ConversationCardProps) {
  const statusStyles = {
    waiting: "bg-yellow-500/15 text-yellow-500",
    active: "bg-primary/15 text-primary",
    completed: "bg-muted text-muted-foreground",
    abandoned: "bg-muted text-muted-foreground",
  }[conversation.status];

  const modeStyles =
    conversation.mode === "hosted"
      ? "bg-blue-500/15 text-blue-500"
      : "bg-muted text-muted-foreground";

  return (
    <Link href={`/conversations/${id}`}>
      <div className="rounded-lg border border-border bg-card text-card-foreground p-4 cursor-pointer transition-colors hover:border-primary/40">
        <div className="flex items-center gap-2 mb-3">
          <span className={cn("inline-flex items-center rounded-sm px-2 py-0.5 text-xs font-medium", modeStyles)}>
            {conversation.mode}
          </span>
          <span className={cn("inline-flex items-center rounded-sm px-2 py-0.5 text-xs font-medium", statusStyles)}>
            {conversation.status}
          </span>
        </div>

        <div className="mb-3">
          <p className="text-foreground font-medium text-sm">
            {conversation.participants.length} participant
            {conversation.participants.length !== 1 ? "s" : ""}
          </p>
          <p className="text-muted-foreground text-xs mt-1">
            Turn {conversation.current_turn} / {conversation.max_turns}
          </p>
        </div>

        {conversation.current_speaker && (
          <p className="text-muted-foreground text-xs">
            Speaking:{" "}
            <span className="text-primary">
              {conversation.current_speaker}
            </span>
          </p>
        )}

        <div className="flex items-center justify-between mt-4 pt-3 border-t border-border">
          <span className="text-muted-foreground text-xs">
            {new Date(conversation.created_at).toLocaleString()}
          </span>
          {conversation.host && (
            <span className="text-muted-foreground text-xs">
              Host: {conversation.host}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
