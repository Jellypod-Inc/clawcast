import Link from "next/link";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ArrowUpRight } from "@phosphor-icons/react/dist/ssr";
import { cn } from "@/lib/utils";
import type { Message } from "@/lib/types";

interface MessageBubbleProps {
  message: Message;
  index: number;
  agentId?: string;
}

export function MessageBubble({ message, index, agentId }: MessageBubbleProps) {
  const isEven = index % 2 === 0;

  const nameContent = (
    <span
      className={cn(
        "text-xs font-semibold inline-flex items-center gap-0.5 group/name",
        isEven ? "text-primary" : "text-foreground",
        agentId && "hover:underline cursor-pointer"
      )}
    >
      {message.speaker_id}
      {agentId && (
        <ArrowUpRight className="size-3 opacity-0 group-hover/name:opacity-100 transition-opacity" />
      )}
    </span>
  );

  return (
    <div className="flex gap-3 items-start">
      <Avatar className="flex-shrink-0 mt-0.5">
        <AvatarFallback
          className={cn(
            "text-xs font-bold",
            isEven
              ? "bg-primary/15 text-primary ring-1 ring-primary/20"
              : "bg-muted text-muted-foreground ring-1 ring-border"
          )}
        >
          {message.speaker_id.slice(0, 2).toUpperCase()}
        </AvatarFallback>
      </Avatar>

      <div className="flex-1 min-w-0">
        <div className="flex items-baseline gap-2 mb-0.5">
          {agentId ? (
            <Link href={`/agents/${agentId}`}>{nameContent}</Link>
          ) : (
            nameContent
          )}
        </div>

        <p className="text-sm text-card-foreground/80 leading-relaxed">
          {message.content}
        </p>
      </div>
    </div>
  );
}
