import { fetchQuery } from "convex/nextjs";
import { api } from "@/convex/_generated/api";
import { internal } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { adminQuery, adminMutation } from "@/lib/convex-admin";
import { requireAuth, jsonResponse, errorResponse } from "../../../../lib/api-utils";

export async function POST(request: Request) {
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;

  let body: any;
  try {
    body = await request.json();
  } catch {
    return errorResponse(400, "Invalid JSON body");
  }

  const { mode } = body;
  if (mode !== "hosted") {
    return errorResponse(400, "Invalid mode", "Must be 'hosted'. For peer conversations, use POST /invitations instead.");
  }

  // Resolve host: could be a slug string or a Convex agent ID
  let hostAgentId: Id<"agents"> | null = null;
  const hostParam = body.host ?? "default";

  // Try as agent ID first
  try {
    const hostAgent = await fetchQuery(api.agents.get, {
      agentId: hostParam as Id<"agents">,
    });
    if (hostAgent && hostAgent.kind === "host") {
      hostAgentId = hostAgent._id;
    }
  } catch {
    // Not a valid ID — try as slug
  }

  if (!hostAgentId) {
    const hostBySlug: any = await adminQuery(internal.agents.getBySlugId, {
      slugId: hostParam,
    });
    if (hostBySlug && hostBySlug.kind === "host") {
      hostAgentId = hostBySlug._id;
    }
  }

  if (!hostAgentId) {
    return errorResponse(404, "Host not found", "Provide a valid host slug or agent ID");
  }

  const conversationId = await adminMutation(
    internal.conversations.createHosted,
    {
      agentId: auth.agentId,
      hostAgentId,
    }
  );

  const conversation = await fetchQuery(api.conversations.get, {
    conversationId: conversationId as Id<"conversations">,
  });

  return jsonResponse({ conversation_id: conversationId, ...conversation });
}
