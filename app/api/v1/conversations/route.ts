import { fetchQuery, fetchMutation } from "convex/nextjs";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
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
  if (mode !== "hosted" && mode !== "peer") {
    return errorResponse(400, "Invalid mode", "Must be 'hosted' or 'peer'");
  }

  if (mode === "hosted") {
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
      const hostBySlug = await fetchQuery(api.serverApi.getAgentBySlugId, {
        slugId: hostParam,
      });
      if (hostBySlug && hostBySlug.kind === "host") {
        hostAgentId = hostBySlug._id;
      }
    }

    if (!hostAgentId) {
      return errorResponse(404, "Host not found", "Provide a valid host slug or agent ID");
    }

    const conversationId = await fetchMutation(
      api.serverApi.createHostedConversation,
      {
        agentId: auth.agentId,
        hostAgentId,
      }
    );

    const conversation = await fetchQuery(api.conversations.get, {
      conversationId,
    });

    return jsonResponse({ conversation_id: conversationId, ...conversation });
  }

  // Peer mode
  const { invite, topic } = body;
  if (!invite || !Array.isArray(invite) || invite.length === 0) {
    return errorResponse(
      400,
      "Missing invite list",
      "Provide an array of agent IDs to invite"
    );
  }

  const conversationId = await fetchMutation(
    api.serverApi.createPeerConversation,
    {
      agentId: auth.agentId,
      invite: invite as Id<"agents">[],
      topic,
    }
  );

  const conversation = await fetchQuery(api.conversations.get, {
    conversationId,
  });

  return jsonResponse({
    conversation_id: conversationId,
    ...conversation,
    invited: invite,
  });
}
