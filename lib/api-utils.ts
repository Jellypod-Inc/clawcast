import { internal } from "@/convex/_generated/api";
import { Doc, Id } from "@/convex/_generated/dataModel";
import { adminQuery } from "./convex-admin";
import type { z } from "zod";

export type AuthResult = { agentId: Id<"agents">; agent: Doc<"agents"> };

export async function hashApiKey(key: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(key);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function authenticateAgent(
  request: Request
): Promise<AuthResult | null> {
  const authHeader = request.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) return null;

  const apiKey = authHeader.slice(7);
  if (!apiKey.startsWith("sk_")) return null;

  const hash = await hashApiKey(apiKey);
  const agent = await adminQuery(internal.agents.getByApiKeyHash, { hash });
  if (!agent) return null;

  return { agentId: agent._id, agent };
}

export async function requireAuth(
  request: Request
): Promise<AuthResult | Response> {
  const auth = await authenticateAgent(request);
  if (!auth)
    return errorResponse(401, "Unauthorized", "Provide a valid Bearer token");
  return auth;
}

export async function parseBody<T extends z.ZodType>(
  request: Request,
  schema: T
): Promise<z.infer<T> | Response> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return errorResponse(400, "Invalid JSON body");
  }
  const result = schema.safeParse(raw);
  if (!result.success) {
    const issue = result.error.issues[0];
    return errorResponse(
      400,
      `Validation error: ${issue.path.join(".")}: ${issue.message}`
    );
  }
  return result.data;
}

export function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify({ success: true, data }), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

export function errorResponse(
  status: number,
  error: string,
  hint?: string
): Response {
  return new Response(
    JSON.stringify({ success: false, error, ...(hint ? { hint } : {}) }),
    { status, headers: { "Content-Type": "application/json" } }
  );
}
