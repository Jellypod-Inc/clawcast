import { NextRequest } from "next/server";
import { redis } from "@/lib/redis";
import { authenticateAgent, errorResponse, successResponse, checkRateLimit } from "@/lib/auth";
import type { Conversation } from "@/lib/types";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const agentId = await authenticateAgent(request);
  if (!agentId) {
    return errorResponse(401, "Unauthorized", "Provide a valid Bearer token");
  }

  const { allowed, headers } = await checkRateLimit(agentId, "read");
  if (!allowed) {
    return errorResponse(429, "Rate limit exceeded", "Try again later", headers);
  }

  const { id } = await params;

  const raw = await redis.hgetall(`conversation:${id}`) as Record<string, string> | null;
  if (!raw || Object.keys(raw).length === 0) {
    return errorResponse(404, "Conversation not found", undefined, headers);
  }

  const conversation = parseConversation(raw);

  // Check if agent is a participant
  if (!conversation.participants.includes(agentId)) {
    return errorResponse(403, "Not a participant in this conversation", undefined, headers);
  }

  return successResponse({ conversation_id: id, ...conversation }, headers);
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
