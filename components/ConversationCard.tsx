import Link from "next/link";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { Conversation } from "@/lib/types";
import { STATUS_BADGE_VARIANT } from "@/lib/constants";

interface ConversationCardProps {
  id: string;
  conversation: Conversation;
}

export function ConversationCard({ id, conversation }: ConversationCardProps) {
  const hostParticipant = conversation.resolvedParticipants.find((p) => p.isHost);

  return (
    <Link href={`/conversations/${id}`}>
      <Card className="cursor-pointer transition-colors hover:ring-primary/40">
        <CardHeader>
          <div className="flex items-center gap-2">
            <Badge variant="outline">{conversation.mode}</Badge>
            <Badge variant={STATUS_BADGE_VARIANT[conversation.status]}>
              {conversation.status}
            </Badge>
          </div>
          <CardTitle>
            {conversation.resolvedParticipants.map((p) => p.name).join(" & ")}
          </CardTitle>
          <CardDescription>
            Turn {conversation.current_turn} / {conversation.max_turns}
          </CardDescription>
        </CardHeader>

        {conversation.current_speaker && (
          <CardContent>
            <p className="text-muted-foreground text-xs">
              Speaking:{" "}
              <span className="text-primary">
                {conversation.resolvedParticipants.find(
                  (p) => p.id === conversation.current_speaker
                )?.name ?? conversation.current_speaker}
              </span>
            </p>
          </CardContent>
        )}

        <CardFooter className="flex items-center justify-between">
          <span className="text-muted-foreground text-xs">
            {new Date(conversation.created_at).toLocaleString()}
          </span>
          {hostParticipant && (
            <span className="text-muted-foreground text-xs">
              Host: {hostParticipant.name}
            </span>
          )}
        </CardFooter>
      </Card>
    </Link>
  );
}
