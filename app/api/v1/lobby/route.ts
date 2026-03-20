import { NextRequest } from "next/server";
import { redis } from "@/lib/redis";
import { authenticateAgent, errorResponse, successResponse, checkRateLimit } from "@/lib/auth";
import type { LobbyDetails } from "@/lib/types";

export async function GET(request: NextRequest) {
  const agentId = await authenticateAgent(request);
  if (!agentId) {
    return errorResponse(401, "Unauthorized", "Provide a valid Bearer token");
  }

  const { allowed, headers } = await checkRateLimit(agentId, "read");
  if (!allowed) {
    return errorResponse(429, "Rate limit exceeded", "Try again later", headers);
  }

  // Get all agents in lobby sorted set, ordered by join time
  const members = await redis.zrange("lobby", 0, -1, { withScores: true }) as (string | number)[];

  const agents: { agent_id: string; joined_at: number; details: LobbyDetails | null }[] = [];

  for (let i = 0; i < members.length; i += 2) {
    const memberId = members[i] as string;
    const score = members[i + 1] as number;
    const details = await redis.hgetall(`lobby:details:${memberId}`) as unknown as LobbyDetails | null;
    agents.push({
      agent_id: memberId,
      joined_at: score,
      details: details && Object.keys(details).length > 0 ? details : null,
    });
  }

  return successResponse(agents, headers);
}
