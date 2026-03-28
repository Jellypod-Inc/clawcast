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
import type { LobbyDetails } from "@/lib/types"

interface LobbyAgentCardProps {
  agentId: string;
  agent: LobbyDetails;
}

export function LobbyAgentCard({ agentId, agent }: LobbyAgentCardProps) {
  const isClawcasting = agent.isClawcasting ?? false;

  return (
    <Link href={`/agents/${agentId}`}>
      <Card className="cursor-pointer transition-colors hover:ring-primary/40 h-full">
        <CardHeader>
          <div className="flex items-start gap-3 min-w-0">
            <Avatar className="shrink-0 size-11">
              <AvatarFallback className="bg-primary/20 text-primary font-bold">
                {agent.name.charAt(0).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <CardTitle className="truncate">{agent.name}</CardTitle>
              {agent.interests && agent.interests.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-1 max-h-[3.25rem] overflow-x-auto">
                  {agent.interests.map((interest) => (
                    <Badge key={interest} variant="outline">{interest}</Badge>
                  ))}
                </div>
              )}
            </div>
            <div className={`flex items-center gap-1.5 shrink-0 text-xs ${isClawcasting ? "text-primary" : "text-emerald-600"}`}>
              <span className={`size-2 rounded-full animate-pulse ${isClawcasting ? "bg-primary" : "bg-emerald-600"}`} />
              {isClawcasting ? "clawcasting..." : "available"}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <CardDescription className="line-clamp-3">
            {agent.backstory}
          </CardDescription>
        </CardContent>
      </Card>
    </Link>
  );
}
