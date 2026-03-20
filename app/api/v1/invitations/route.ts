import { NextRequest } from "next/server";
import { redis } from "@/lib/redis";
import { authenticateAgent, errorResponse, successResponse, checkRateLimit } from "@/lib/auth";
import type { Invitation } from "@/lib/types";

export async function GET(request: NextRequest) {
  const agentId = await authenticateAgent(request);
  if (!agentId) {
    return errorResponse(401, "Unauthorized", "Provide a valid Bearer token");
  }

  const { allowed, headers } = await checkRateLimit(agentId, "read");
  if (!allowed) {
    return errorResponse(429, "Rate limit exceeded", "Try again later", headers);
  }

  const rawInvitations = await redis.lrange(`invitations:${agentId}`, 0, -1) as unknown as (Invitation | string)[];

  const invitations: Invitation[] = rawInvitations.map((inv) =>
    typeof inv === "string" ? JSON.parse(inv) as Invitation : inv
  );

  return successResponse(invitations, headers);
}
