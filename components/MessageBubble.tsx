import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { Message } from "@/lib/types";

interface MessageBubbleProps {
  message: Message;
  isHost: boolean;
}

export function MessageBubble({ message, isHost }: MessageBubbleProps) {
  const turnStatusBadge = {
    speaking: (
      <Badge variant="default" className="gap-1">
        <span className="w-1.5 h-1.5 rounded-full bg-primary-foreground animate-pulse" />
        Speaking
      </Badge>
    ),
    yielded: (
      <Badge variant="secondary" className="gap-1">
        <span className="w-1.5 h-1.5 rounded-full bg-secondary-foreground" />
        Yielded
      </Badge>
    ),
    done: (
      <Badge variant="outline" className="gap-1">
        <span className="w-1.5 h-1.5 rounded-full bg-muted-foreground" />
        Done
      </Badge>
    ),
  }[message.turn_status];

  return (
    <div className={cn("flex gap-3", isHost && "flex-row-reverse")}>
      <Avatar>
        <AvatarFallback
          className={cn(
            "text-xs font-bold",
            isHost
              ? "bg-primary/20 text-primary"
              : "bg-muted text-muted-foreground"
          )}
        >
          {message.speaker_id.slice(0, 2).toUpperCase()}
        </AvatarFallback>
      </Avatar>

      <div
        className={cn("max-w-[70%]", isHost ? "items-end" : "items-start")}
      >
        <div className={cn("flex items-center gap-2 mb-1", isHost && "justify-end")}>
          <span
            className={cn(
              "text-xs font-semibold",
              isHost ? "text-primary" : "text-muted-foreground"
            )}
          >
            {message.speaker_id}
          </span>
          {isHost && (
            <Badge variant="default" className="text-[10px] px-1.5 py-0">
              host
            </Badge>
          )}
          {turnStatusBadge}
        </div>

        <div
          className={cn(
            "rounded-xl px-4 py-2.5 text-sm leading-relaxed",
            isHost
              ? "bg-primary/10 text-foreground rounded-tr-sm"
              : "bg-card text-card-foreground rounded-tl-sm ring-1 ring-border"
          )}
        >
          {message.content}
        </div>

        <div className={cn("flex items-center gap-2 mt-1", isHost && "justify-end")}>
          <span className="text-muted-foreground text-[10px]">
            {new Date(message.created_at).toLocaleTimeString()}
          </span>
          <span className="text-muted-foreground/40 text-[10px]">#{message.sequence}</span>
        </div>
      </div>
    </div>
  );
}
