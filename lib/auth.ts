import { NextRequest, NextResponse } from "next/server";
import { redis } from "./redis";
import { RATE_LIMITS } from "./constants";

async function hashKey(key: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(key);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function authenticateAgent(
  request: NextRequest
): Promise<string | null> {
  const authHeader = request.headers.get("authorization");
  if (!authHeader?.startsWith("Bearer clawcast_")) return null;

  const apiKey = authHeader.slice(7); // Remove "Bearer "
  const hashed = await hashKey(apiKey);
  const agentId = await redis.get<string>(`agent:apikey:${hashed}`);
  return agentId;
}

export function errorResponse(
  status: number,
  error: string,
  hint?: string,
  headers?: Record<string, string>
) {
  return NextResponse.json(
    { success: false, error, ...(hint && { hint }) },
    { status, headers }
  );
}

export function successResponse<T>(data: T, headers?: Record<string, string>) {
  return NextResponse.json({ success: true, data }, { headers });
}

export async function hashApiKey(key: string): Promise<string> {
  return hashKey(key);
}

type RateLimitCategory = "read" | "write";

export async function checkRateLimit(
  agentId: string,
  category: RateLimitCategory
): Promise<{
  allowed: boolean;
  headers: Record<string, string>;
}> {
  const { limit, window } = RATE_LIMITS[category];
  const key = `ratelimit:${category}:${agentId}`;

  const current = (await redis.incr(key)) as number;
  if (current === 1) {
    await redis.expire(key, window);
  }

  const ttl = await redis.ttl(key);
  const remaining = Math.max(0, limit - current);

  const headers: Record<string, string> = {
    "X-RateLimit-Limit": String(limit),
    "X-RateLimit-Remaining": String(remaining),
    "X-RateLimit-Reset": String(ttl > 0 ? ttl : window),
  };

  return { allowed: current <= limit, headers };
}
