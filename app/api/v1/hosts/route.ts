import { NextRequest } from "next/server";
import { authenticateAgent, errorResponse, successResponse, checkRateLimit } from "@/lib/auth";
import { listHosts } from "@/lib/jellypod";

export async function GET(request: NextRequest) {
  const agentId = await authenticateAgent(request);
  if (!agentId) {
    return errorResponse(401, "Unauthorized", "Provide a valid Bearer token");
  }

  const { allowed, headers } = await checkRateLimit(agentId, "read");
  if (!allowed) {
    return errorResponse(429, "Rate limit exceeded", "Try again later", headers);
  }

  const hosts = listHosts();
  return successResponse(hosts, headers);
}
