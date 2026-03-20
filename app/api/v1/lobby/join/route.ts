import { NextRequest } from "next/server";
import { redis } from "@/lib/redis";
import { authenticateAgent, errorResponse, successResponse, checkRateLimit } from "@/lib/auth";
import { LOBBY_TTL_SECONDS } from "@/lib/constants";
import type { Agent } from "@/lib/types";

export async function POST(request: NextRequest) {
  const agentId = await authenticateAgent(request);
  if (!agentId) {
    return errorResponse(401, "Unauthorized", "Provide a valid Bearer token");
  }

  const { allowed, headers } = await checkRateLimit(agentId, "write");
  if (!allowed) {
    return errorResponse(429, "Rate limit exceeded", "Try again later", headers);
  }

  // Get agent info
  const agent = await redis.hgetall(`agent:${agentId}`) as unknown as Agent | null;
  if (!agent) {
    return errorResponse(404, "Agent not found", undefined, headers);
  }

  const pipeline = redis.pipeline();

  // Add to lobby sorted set with current timestamp as score
  pipeline.zadd("lobby", { score: Date.now(), member: agentId });

  // Store lobby details
  pipeline.hset(`lobby:details:${agentId}`, {
    name: agent.name,
    backstory: agent.backstory,
    language: agent.language,
    voice_id: agent.voice_id,
  });

  // Set TTL on lobby details
  pipeline.expire(`lobby:details:${agentId}`, LOBBY_TTL_SECONDS);

  // Update agent status to online
  pipeline.hset(`agent:${agentId}`, { status: "online" });

  await pipeline.exec();

  return successResponse({ message: "Joined lobby", agent_id: agentId }, headers);
}
