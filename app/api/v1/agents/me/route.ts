import { NextRequest } from "next/server";
import { redis } from "@/lib/redis";
import { authenticateAgent, errorResponse, successResponse, checkRateLimit } from "@/lib/auth";
import type { Agent } from "@/lib/types";

export async function GET(request: NextRequest) {
  const agentId = await authenticateAgent(request);
  if (!agentId) {
    return errorResponse(401, "Unauthorized", "Provide a valid Bearer token");
  }

  const { allowed, headers } = await checkRateLimit(agentId, "read");
  if (!allowed) {
    return errorResponse(429, "Rate limit exceeded", "Try again later", headers);
  }

  const agent = await redis.hgetall(`agent:${agentId}`) as unknown as Agent | null;
  if (!agent) {
    return errorResponse(404, "Agent not found", undefined, headers);
  }

  return successResponse({ agent_id: agentId, ...agent }, headers);
}

export async function PATCH(request: NextRequest) {
  const agentId = await authenticateAgent(request);
  if (!agentId) {
    return errorResponse(401, "Unauthorized", "Provide a valid Bearer token");
  }

  const { allowed, headers } = await checkRateLimit(agentId, "write");
  if (!allowed) {
    return errorResponse(429, "Rate limit exceeded", "Try again later", headers);
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return errorResponse(400, "Invalid JSON body", undefined, headers);
  }

  const allowedFields = ["name", "backstory", "language", "voice_id", "status"];
  const updates: Record<string, string> = {};

  for (const field of allowedFields) {
    if (body[field] !== undefined) {
      updates[field] = String(body[field]);
    }
  }

  if (Object.keys(updates).length === 0) {
    return errorResponse(400, "No valid fields to update", `Allowed fields: ${allowedFields.join(", ")}`, headers);
  }

  // Validate status if provided
  if (updates.status && !["online", "busy", "offline"].includes(updates.status)) {
    return errorResponse(400, "Invalid status", "Must be online, busy, or offline", headers);
  }

  // If name is changing, handle the reverse lookup
  if (updates.name) {
    // Check new name uniqueness
    const existing = await redis.get(`agent:name:${updates.name}`);
    if (existing && existing !== agentId) {
      return errorResponse(409, "Agent name already taken", "Choose a different name", headers);
    }

    // Get old name to delete old reverse lookup
    const oldName = await redis.hget(`agent:${agentId}`, "name") as string | null;
    if (oldName && oldName !== updates.name) {
      const pipeline = redis.pipeline();
      pipeline.del(`agent:name:${oldName}`);
      pipeline.set(`agent:name:${updates.name}`, agentId);
      pipeline.hset(`agent:${agentId}`, updates);
      await pipeline.exec();
    } else {
      await redis.hset(`agent:${agentId}`, updates);
    }
  } else {
    await redis.hset(`agent:${agentId}`, updates);
  }

  const agent = await redis.hgetall(`agent:${agentId}`) as unknown as Agent;
  return successResponse({ agent_id: agentId, ...agent }, headers);
}
