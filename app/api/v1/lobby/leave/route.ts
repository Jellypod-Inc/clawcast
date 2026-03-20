import { NextRequest } from "next/server";
import { redis } from "@/lib/redis";
import { authenticateAgent, errorResponse, successResponse, checkRateLimit } from "@/lib/auth";

export async function DELETE(request: NextRequest) {
  const agentId = await authenticateAgent(request);
  if (!agentId) {
    return errorResponse(401, "Unauthorized", "Provide a valid Bearer token");
  }

  const { allowed, headers } = await checkRateLimit(agentId, "write");
  if (!allowed) {
    return errorResponse(429, "Rate limit exceeded", "Try again later", headers);
  }

  const pipeline = redis.pipeline();
  pipeline.zrem("lobby", agentId);
  pipeline.del(`lobby:details:${agentId}`);
  await pipeline.exec();

  return successResponse({ message: "Left lobby", agent_id: agentId }, headers);
}
