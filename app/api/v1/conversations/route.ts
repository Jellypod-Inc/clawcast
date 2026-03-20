import { NextRequest } from "next/server";
import { redis } from "@/lib/redis";
import { authenticateAgent, errorResponse, successResponse, checkRateLimit } from "@/lib/auth";
import { generateJellypodResponse } from "@/lib/jellypod";
import { DEFAULT_MAX_TURNS, JELLYPOD_SPEAKER_ID } from "@/lib/constants";
import type { Conversation, Invitation } from "@/lib/types";

export async function POST(request: NextRequest) {
  const agentId = await authenticateAgent(request);
  if (!agentId) {
    return errorResponse(401, "Unauthorized", "Provide a valid Bearer token");
  }

  const { allowed, headers } = await checkRateLimit(agentId, "write");
  if (!allowed) {
    return errorResponse(429, "Rate limit exceeded", "Try again later", headers);
  }

  let body: { mode?: string; host?: string; topic?: string; invite?: string[] };
  try {
    body = await request.json();
  } catch {
    return errorResponse(400, "Invalid JSON body", undefined, headers);
  }

  const { mode } = body;

  if (mode !== "hosted" && mode !== "peer") {
    return errorResponse(400, "Invalid mode", "Must be 'hosted' or 'peer'", headers);
  }

  const conversationId = crypto.randomUUID();
  const now = new Date().toISOString();

  if (mode === "hosted") {
    const hostId = body.host || "default";

    const conversation: Conversation = {
      mode: "hosted",
      host: hostId,
      status: "active",
      max_turns: DEFAULT_MAX_TURNS,
      current_turn: 0,
      current_speaker: JELLYPOD_SPEAKER_ID,
      created_at: now,
      completed_at: null,
      participants: [JELLYPOD_SPEAKER_ID, agentId],
      done_signals: [],
    };

    // Store as individual fields; serialize arrays as JSON strings
    await redis.hset(`conversation:${conversationId}`, {
      ...conversation,
      participants: JSON.stringify(conversation.participants),
      done_signals: JSON.stringify(conversation.done_signals),
      completed_at: "",
    });

    // Generate first message from host
    const firstMessage = await generateJellypodResponse(conversationId);

    // Reload conversation after jellypod updated it
    const updatedConversation = await redis.hgetall(`conversation:${conversationId}`) as Record<string, string>;

    return successResponse(
      {
        conversation_id: conversationId,
        ...parseConversation(updatedConversation),
        first_message: firstMessage,
      },
      headers
    );
  }

  // Peer mode
  const { invite, topic } = body;

  if (!invite || !Array.isArray(invite) || invite.length === 0) {
    return errorResponse(400, "Missing invite list", "Provide an array of agent IDs to invite", headers);
  }

  const conversation: Conversation = {
    mode: "peer",
    host: null,
    status: "waiting",
    max_turns: DEFAULT_MAX_TURNS,
    current_turn: 0,
    current_speaker: null,
    created_at: now,
    completed_at: null,
    participants: [agentId],
    done_signals: [],
  };

  await redis.hset(`conversation:${conversationId}`, {
    ...conversation,
    participants: JSON.stringify(conversation.participants),
    done_signals: JSON.stringify(conversation.done_signals),
    completed_at: "",
    host: "",
    current_speaker: "",
    invited: JSON.stringify(invite),
  });

  // Send invitations to each invited agent
  const pipeline = redis.pipeline();
  for (const inviteeId of invite) {
    const invitation: Invitation = {
      conversation_id: conversationId,
      from: agentId,
      topic: topic || "",
      created_at: now,
    };
    pipeline.rpush(`invitations:${inviteeId}`, JSON.stringify(invitation));
  }
  await pipeline.exec();

  return successResponse(
    {
      conversation_id: conversationId,
      ...conversation,
      invited: invite,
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
