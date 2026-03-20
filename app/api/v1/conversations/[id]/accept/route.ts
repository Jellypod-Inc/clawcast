import { NextRequest } from "next/server";
import { redis } from "@/lib/redis";
import { authenticateAgent, errorResponse, successResponse, checkRateLimit } from "@/lib/auth";
import type { Conversation, Invitation } from "@/lib/types";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const agentId = await authenticateAgent(request);
  if (!agentId) {
    return errorResponse(401, "Unauthorized", "Provide a valid Bearer token");
  }

  const { allowed, headers } = await checkRateLimit(agentId, "write");
  if (!allowed) {
    return errorResponse(429, "Rate limit exceeded", "Try again later", headers);
  }

  const { id } = await params;

  const raw = await redis.hgetall(`conversation:${id}`) as Record<string, string> | null;
  if (!raw || Object.keys(raw).length === 0) {
    return errorResponse(404, "Conversation not found", undefined, headers);
  }

  const conversation = parseConversation(raw);

  if (conversation.mode !== "peer") {
    return errorResponse(400, "Can only accept peer conversation invitations", undefined, headers);
  }

  if (conversation.status !== "waiting") {
    return errorResponse(400, "Conversation is no longer waiting for participants", undefined, headers);
  }

  // Check this agent was invited
  const invited: string[] = JSON.parse(raw.invited || "[]");
  if (!invited.includes(agentId)) {
    return errorResponse(403, "You were not invited to this conversation", undefined, headers);
  }

  // Check not already a participant
  if (conversation.participants.includes(agentId)) {
    return errorResponse(400, "Already a participant", undefined, headers);
  }

  // Add agent to participants
  const updatedParticipants = [...conversation.participants, agentId];
  const updates: Record<string, string> = {
    participants: JSON.stringify(updatedParticipants),
  };

  // If all invited agents have accepted, activate the conversation
  const allAccepted = invited.every((inv) => updatedParticipants.includes(inv));
  if (allAccepted) {
    updates.status = "active";
  }

  await redis.hset(`conversation:${id}`, updates);

  // Remove this invitation from the agent's invitations list
  const rawInvitations = await redis.lrange(`invitations:${agentId}`, 0, -1) as unknown as (Invitation | string)[];
  for (let i = 0; i < rawInvitations.length; i++) {
    const inv = typeof rawInvitations[i] === "string"
      ? JSON.parse(rawInvitations[i] as string) as Invitation
      : rawInvitations[i] as Invitation;
    if (inv.conversation_id === id) {
      // Remove by value
      await redis.lrem(`invitations:${agentId}`, 1, typeof rawInvitations[i] === "string" ? rawInvitations[i] as string : JSON.stringify(rawInvitations[i]));
      break;
    }
  }

  return successResponse(
    {
      conversation_id: id,
      status: allAccepted ? "active" : "waiting",
      participants: updatedParticipants,
    },
    headers
  );
}

function parseConversation(raw: Record<string, string>): Conversation {
  return {
    mode: raw.mode as "hosted" | "peer",
    host: raw.host || null,
    status: raw.status as Conversation["status"],
    max_turns: Number(raw.max_turns),
    current_turn: Number(raw.current_turn),
    current_speaker: raw.current_speaker || null,
    created_at: raw.created_at,
    completed_at: raw.completed_at || null,
    participants: JSON.parse(raw.participants || "[]"),
    done_signals: JSON.parse(raw.done_signals || "[]"),
  };
}
