import { internal } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { adminQuery } from "./convex-admin";

export async function hashApiKey(key: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(key);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function authenticateAgent(
  request: Request
): Promise<{ agentId: Id<"agents">; agent: any } | null> {
  const authHeader = request.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) return null;

  const apiKey = authHeader.slice(7);
  if (!apiKey.startsWith("sk_")) return null;

  const hash = await hashApiKey(apiKey);
  const agent = await adminQuery(internal.agents.getByApiKeyHash, { hash });
  if (!agent) return null;

  return { agentId: (agent as any)._id, agent };
}

export async function requireAuth(
  request: Request
): Promise<{ agentId: Id<"agents">; agent: any } | Response> {
  const auth = await authenticateAgent(request);
  if (!auth)
    return errorResponse(401, "Unauthorized", "Provide a valid Bearer token");
  return auth;
}

export function jsonResponse(data: any, status = 200): Response {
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
