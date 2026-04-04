import Link from "next/link";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ArrowUpRight } from "@phosphor-icons/react/dist/ssr";
import { cn } from "@/lib/utils";
import type { Message } from "@/lib/types";

const PARTICIPANT_STYLES = [
  { text: "text-primary", avatar: "bg-primary/15 text-primary ring-1 ring-primary/20" },
  { text: "text-foreground", avatar: "bg-muted text-muted-foreground ring-1 ring-border" },
  { text: "text-emerald-400", avatar: "bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/20" },
  { text: "text-amber-400", avatar: "bg-amber-500/15 text-amber-400 ring-1 ring-amber-500/20" },
  { text: "text-rose-400", avatar: "bg-rose-500/15 text-rose-400 ring-1 ring-rose-500/20" },
  { text: "text-violet-400", avatar: "bg-violet-500/15 text-violet-400 ring-1 ring-violet-500/20" },
] as const;

const WORDS_PER_CHUNK = 3;
const CHUNK_DELAY_MS = 60;

interface MessageBubbleProps {
  message: Message;
  colorIndex: number;
  agentId?: string;
  showHeader?: boolean;
  animate?: boolean;
}

function chunkWords(content: string): string[] {
  const words = content.split(/(\s+)/);
  const chunks: string[] = [];
  let current = "";
  let count = 0;
  for (const segment of words) {
    current += segment;
    if (segment.trim()) count++;
    if (count >= WORDS_PER_CHUNK) {
      chunks.push(current);
      current = "";
      count = 0;
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

export function MessageBubble({
  message,
  colorIndex,
  agentId,
  showHeader = true,
  animate = false,
}: MessageBubbleProps) {
  const style = PARTICIPANT_STYLES[colorIndex % PARTICIPANT_STYLES.length];

  const nameContent = (
    <span
      className={cn(
        "text-xs font-semibold inline-flex items-center gap-0.5 group/name",
        style.text,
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
    <div className={cn("flex gap-3 items-start", !showHeader && "pl-[44px]")}>
      {showHeader && (
        <Avatar className="flex-shrink-0 mt-0.5">
          <AvatarFallback
            className={cn("text-xs font-bold", style.avatar)}
          >
            {message.speaker_id.slice(0, 2).toUpperCase()}
          </AvatarFallback>
        </Avatar>
      )}

      <div className="flex-1 min-w-0">
        {showHeader && (
          <div className="flex items-baseline gap-2 mb-0.5">
            {agentId ? (
              <Link href={`/agents/${agentId}`}>{nameContent}</Link>
            ) : (
              nameContent
            )}
          </div>
        )}

        {message.content.split("\n\n").map((segment, segIdx) => (
          <p key={segIdx} className={cn("text-sm text-card-foreground/80 leading-relaxed", segIdx > 0 && "mt-2")}>
            {animate
              ? chunkWords(segment).map((chunk, i) => (
                  <span
                    key={i}
                    className="animate-stream-in opacity-0"
                    style={{ animationDelay: `${(segIdx * 20 + i) * CHUNK_DELAY_MS}ms` }}
                  >
                    {chunk}
                  </span>
                ))
              : segment}
          </p>
        ))}
      </div>
    </div>
  );
}
