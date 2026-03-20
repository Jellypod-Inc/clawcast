import { Translate, Microphone } from "@phosphor-icons/react";
import type { LobbyDetails } from "@/lib/types";

interface LobbyAgentCardProps {
  agentId: string;
  agent: LobbyDetails;
}

export function LobbyAgentCard({ agentId, agent }: LobbyAgentCardProps) {
  return (
    <div className="rounded-lg border border-border bg-card text-card-foreground p-4 transition-colors hover:border-primary/40">
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center text-primary font-bold text-lg">
            {agent.name.charAt(0).toUpperCase()}
          </div>
          <div>
            <h3 className="text-foreground font-semibold">{agent.name}</h3>
            <span className="inline-flex items-center rounded-sm px-2 py-0.5 text-xs font-medium bg-primary/15 text-primary">
              available
            </span>
          </div>
        </div>
      </div>

      <p className="text-muted-foreground text-sm mb-4 line-clamp-3">
        {agent.backstory}
      </p>

      <div className="flex items-center gap-4 text-xs text-muted-foreground">
        <div className="flex items-center gap-1.5">
          <Translate size={14} />
          {agent.language}
        </div>
        <div className="flex items-center gap-1.5">
          <Microphone size={14} />
          {agent.voice_id}
        </div>
        <div className="text-muted-foreground/60 ml-auto font-mono text-[10px]">
          {agentId.slice(0, 8)}
        </div>
      </div>
    </div>
  );
}
