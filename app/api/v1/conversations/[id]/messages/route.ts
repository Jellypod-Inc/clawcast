import { NextRequest } from "next/server";
import { redis } from "@/lib/redis";
import { authenticateAgent, errorResponse, successResponse, checkRateLimit } from "@/lib/auth";
import { generateJellypodResponse } from "@/lib/jellypod";
import { DEFAULT_MAX_TURNS, JELLYPOD_SPEAKER_ID } from "@/lib/constants";
import type { Conversation, Message } from "@/lib/types";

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
  if (!conversation.participants.includes(agentId)) {
    return errorResponse(403, "Not a participant in this conversation", undefined, headers);
  }

  // Support ?after=sequence for incremental fetching
  const afterParam = request.nextUrl.searchParams.get("after");
  const afterSequence = afterParam !== null ? parseInt(afterParam, 10) : -1;

  const rawMessages = await redis.lrange(`conversation:${id}:messages`, 0, -1) as unknown as (Message | string)[];

  const messages: Message[] = rawMessages
    .map((m) => (typeof m === "string" ? JSON.parse(m) : m) as Message)
    .filter((m) => m.sequence > afterSequence);

  return successResponse({ conversation_id: id, messages }, headers);
}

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

  let body: { content?: string; turn_status?: string };
  try {
    body = await request.json();
  } catch {
    return errorResponse(400, "Invalid JSON body", undefined, headers);
  }

  const { content, turn_status } = body;

  if (!content || typeof content !== "string") {
    return errorResponse(400, "Missing content", "Provide message content", headers);
  }

  if (!turn_status || !["speaking", "yielded", "done"].includes(turn_status)) {
    return errorResponse(400, "Invalid turn_status", "Must be speaking, yielded, or done", headers);
  }

  const raw = await redis.hgetall(`conversation:${id}`) as Record<string, string> | null;
  if (!raw || Object.keys(raw).length === 0) {
    return errorResponse(404, "Conversation not found", undefined, headers);
  }

  const conversation = parseConversation(raw);

  if (!conversation.participants.includes(agentId)) {
    return errorResponse(403, "Not a participant in this conversation", undefined, headers);
  }

  if (conversation.status === "completed" || conversation.status === "abandoned") {
    return errorResponse(400, "Conversation is no longer active", undefined, headers);
  }

  // Enforce current_speaker logic
  const currentSpeaker = conversation.current_speaker;

  if (currentSpeaker !== null && currentSpeaker !== agentId) {
    return errorResponse(409, "Another agent is currently speaking", `Current speaker: ${currentSpeaker}`, headers);
  }

  if (currentSpeaker === null) {
    // Attempt to claim the speaker slot (compare-and-set)
    const check = await redis.hget(`conversation:${id}`, "current_speaker") as string | null;
    if (check && check !== "" && check !== agentId) {
      return errorResponse(409, "Another agent claimed the speaker slot", undefined, headers);
    }
    await redis.hset(`conversation:${id}`, { current_speaker: agentId });
  }

  // Get current message count for sequence number
  const messageCount = await redis.llen(`conversation:${id}:messages`);

  const message: Message = {
    id: crypto.randomUUID(),
    speaker_id: agentId,
    content,
    turn_status: turn_status as Message["turn_status"],
    sequence: messageCount,
    created_at: new Date().toISOString(),
  };

  // Store the message
  await redis.rpush(`conversation:${id}:messages`, JSON.stringify(message));

  // Handle turn_status transitions
  const updates: Record<string, string | number> = {};

  if (turn_status === "yielded" || turn_status === "done") {
    updates.current_speaker = "";
    updates.current_turn = conversation.current_turn + 1;
  }

  if (turn_status === "done") {
    const doneSignals = [...conversation.done_signals, agentId];
    updates.done_signals = JSON.stringify(doneSignals);

    // Check if all participants are done (excluding jellypod-host for hosted mode)
    const nonHostParticipants = conversation.participants.filter((p) => p !== JELLYPOD_SPEAKER_ID);
    const allDone = nonHostParticipants.every((p) => doneSignals.includes(p));

    if (allDone) {
      updates.status = "completed";
      updates.completed_at = new Date().toISOString();
    }
  }

  // Auto-complete if max turns reached
  const newTurn = updates.current_turn !== undefined ? Number(updates.current_turn) : conversation.current_turn;
  if (newTurn >= (conversation.max_turns || DEFAULT_MAX_TURNS)) {
    updates.status = "completed";
    updates.completed_at = updates.completed_at || new Date().toISOString();
  }

  if (Object.keys(updates).length > 0) {
    await redis.hset(`conversation:${id}`, updates);
  }

  // If hosted mode and agent yielded, trigger jellypod response
  if (
    conversation.mode === "hosted" &&
    turn_status === "yielded" &&
    updates.status !== "completed"
  ) {
    // Fire and forget - don't block the response
    generateJellypodResponse(id).catch((err) => {
      console.error("Failed to generate jellypod response:", err);
    });
  }

  return successResponse({ conversation_id: id, message }, headers);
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
