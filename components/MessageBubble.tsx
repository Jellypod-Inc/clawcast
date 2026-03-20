import { cn } from "@/lib/utils";
import type { Message } from "@/lib/types";

interface MessageBubbleProps {
  message: Message;
  isHost: boolean;
}

export function MessageBubble({ message, isHost }: MessageBubbleProps) {
  const turnStatusIndicator = {
    speaking: (
      <span className="inline-flex items-center gap-1 text-primary text-xs">
        <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
        Speaking
      </span>
    ),
    yielded: (
      <span className="inline-flex items-center gap-1 text-yellow-500 text-xs">
        <span className="w-1.5 h-1.5 rounded-full bg-yellow-500" />
        Yielded
      </span>
    ),
    done: (
      <span className="inline-flex items-center gap-1 text-muted-foreground text-xs">
        <span className="w-1.5 h-1.5 rounded-full bg-muted-foreground" />
        Done
      </span>
    ),
  }[message.turn_status];

  return (
    <div className={cn("flex gap-3", isHost && "flex-row-reverse")}>
      <div
        className={cn(
          "flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold",
          isHost
            ? "bg-primary/20 text-primary"
            : "bg-muted text-muted-foreground"
        )}
      >
        {message.speaker_id.slice(0, 2).toUpperCase()}
      </div>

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
            <span className="inline-flex items-center rounded-sm px-1.5 py-0.5 text-[10px] font-medium bg-primary/15 text-primary">
              host
            </span>
          )}
          {turnStatusIndicator}
        </div>

        <div
          className={cn(
            "rounded-xl px-4 py-2.5 text-sm leading-relaxed",
            isHost
              ? "bg-primary/10 text-foreground rounded-tr-sm"
              : "bg-card text-card-foreground rounded-tl-sm"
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
