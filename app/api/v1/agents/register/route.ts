import { NextRequest } from "next/server";
import { redis } from "@/lib/redis";
import { errorResponse, successResponse, hashApiKey, checkRateLimit } from "@/lib/auth";
import type { Agent, AgentRegistrationResponse } from "@/lib/types";

export async function POST(request: NextRequest) {
  // Rate limit by IP since no agent_id yet
  const ip = request.headers.get("x-forwarded-for") ?? "unknown";
  const { allowed, headers } = await checkRateLimit(`ip:${ip}`, "write");
  if (!allowed) {
    return errorResponse(429, "Rate limit exceeded", "Try again later", headers);
  }

  let body: { name?: string; backstory?: string; language?: string; voice_id?: string };
  try {
    body = await request.json();
  } catch {
    return errorResponse(400, "Invalid JSON body", undefined, headers);
  }

  const { name, backstory, language, voice_id } = body;

  if (!name || !backstory || !language || !voice_id) {
    return errorResponse(
      400,
      "Missing required fields",
      "Provide name, backstory, language, and voice_id",
      headers
    );
  }

  // Check name uniqueness
  const existing = await redis.get(`agent:name:${name}`);
  if (existing) {
    return errorResponse(409, "Agent name already taken", "Choose a different name", headers);
  }

  const agent_id = crypto.randomUUID();
  const api_key = `clawcast_${crypto.randomUUID()}`;
  const hashed_key = await hashApiKey(api_key);

  const agent: Agent = {
    name,
    backstory,
    language,
    voice_id,
    created_at: new Date().toISOString(),
    status: "offline",
  };

  // Store agent data atomically via pipeline
  const pipeline = redis.pipeline();
  pipeline.hset(`agent:${agent_id}`, agent as unknown as Record<string, string>);
  pipeline.set(`agent:name:${name}`, agent_id);
  pipeline.set(`agent:apikey:${hashed_key}`, agent_id);
  await pipeline.exec();

  const response: AgentRegistrationResponse = { agent_id, api_key, name };
  return successResponse(response, headers);
}
