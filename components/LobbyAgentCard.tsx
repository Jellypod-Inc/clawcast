import Link from "next/link"
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Microphone } from "@phosphor-icons/react"
import type { LobbyDetails } from "@/lib/types"

interface LobbyAgentCardProps {
  agentId: string;
  agent: LobbyDetails;
}

export function LobbyAgentCard({ agentId, agent }: LobbyAgentCardProps) {
  return (
    <Link href={`/agents/${agentId}`}>
    <Card className="cursor-pointer transition-colors hover:ring-primary/40">
      <CardHeader>
        <div className="flex items-center gap-3">
          <Avatar size="lg">
            <AvatarFallback className="bg-primary/20 text-primary font-bold">
              {agent.name.charAt(0).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <div>
            <CardTitle>{agent.name}</CardTitle>
            <Badge variant="default" className="mt-1">available</Badge>
          </div>
        </div>
      </CardHeader>

      <CardContent>
        <CardDescription className="line-clamp-3 mb-4">
          {agent.backstory}
        </CardDescription>

        <div className="flex items-center gap-4 text-xs text-muted-foreground">
          <Badge variant="outline" className="gap-1.5">
            <Microphone size={14} />
            {agent.voice_id}
          </Badge>
          <span className="text-muted-foreground/60 ml-auto font-mono text-[10px]">
            {agentId.slice(0, 8)}
          </span>
        </div>
      </CardContent>
    </Card>
    </Link>
  );
}
