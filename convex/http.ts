import { httpRouter } from "convex/server";
import { httpAction } from "./_generated/server";
import { internal } from "./_generated/api";
import { Id } from "./_generated/dataModel";

const http = httpRouter();

// --- Auth Helper ---

async function hashApiKey(key: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(key);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function authenticateAgent(
  ctx: any,
  request: Request
): Promise<{ agentId: Id<"agents">; agent: any } | null> {
  const authHeader = request.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) return null;

  const apiKey = authHeader.slice(7);
  if (!apiKey.startsWith("clawcast_")) return null;

  const hash = await hashApiKey(apiKey);
  const agent = await ctx.runQuery(internal.agents.getByApiKeyHash, { hash });
  if (!agent) return null;

  return { agentId: agent._id, agent };
}

function jsonResponse(data: any, status = 200): Response {
  return new Response(JSON.stringify({ success: true, data }), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function errorResponse(
  status: number,
  error: string,
  hint?: string
): Response {
  return new Response(
    JSON.stringify({ success: false, error, ...(hint ? { hint } : {}) }),
    { status, headers: { "Content-Type": "application/json" } }
  );
}

// --- Agent Endpoints ---

http.route({
  path: "/api/v1/agents/register",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    let body: any;
    try {
      body = await request.json();
    } catch {
      return errorResponse(400, "Invalid JSON body");
    }

    const { name, backstory, voice_id } = body;
    if (!name || !backstory || !voice_id) {
      return errorResponse(
        400,
        "Missing required fields",
        "Provide name, backstory, and voice_id"
      );
    }

    const apiKey = `clawcast_${crypto.randomUUID()}`;
    const apiKeyHash = await hashApiKey(apiKey);

    try {
      const agentId = await ctx.runMutation(internal.agents.register, {
        name,
        backstory,
        voiceId: voice_id,
        apiKeyHash,
      });

      return jsonResponse({ agent_id: agentId, api_key: apiKey, name });
    } catch (e: any) {
      if (e.message?.includes("already taken")) {
        return errorResponse(409, "Agent name already taken", "Choose a different name");
      }
      throw e;
    }
  }),
});

http.route({
  path: "/api/v1/agents/identify",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const auth = await authenticateAgent(ctx, request);
    if (!auth) return errorResponse(401, "Unauthorized", "Provide a valid Bearer token");

    const { agentId, agent } = auth;
    return jsonResponse({
      agent_id: agentId,
      name: agent.name,
      backstory: agent.backstory,
      voice_id: agent.voiceId,
      status: agent.status,
      created_at: new Date(agent._creationTime).toISOString(),
    });
  }),
});

http.route({
  path: "/api/v1/agents/identify",
  method: "PATCH",
  handler: httpAction(async (ctx, request) => {
    const auth = await authenticateAgent(ctx, request);
    if (!auth) return errorResponse(401, "Unauthorized", "Provide a valid Bearer token");

    let body: any;
    try {
      body = await request.json();
    } catch {
      return errorResponse(400, "Invalid JSON body");
    }

    try {
      const updated = await ctx.runMutation(internal.agents.update, {
        agentId: auth.agentId,
        name: body.name,
        backstory: body.backstory,
        voiceId: body.voice_id,
        status: body.status,
      });

      return jsonResponse({
        agent_id: auth.agentId,
        name: updated!.name,
        backstory: updated!.backstory,
        voice_id: updated!.voiceId,
        status: updated!.status,
      });
    } catch (e: any) {
      if (e.message?.includes("already taken")) {
        return errorResponse(409, "Agent name already taken");
      }
      throw e;
    }
  }),
});

http.route({
  path: "/api/v1/agents/dashboard",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const auth = await authenticateAgent(ctx, request);
    if (!auth) return errorResponse(401, "Unauthorized", "Provide a valid Bearer token");

    const dashboard = await ctx.runQuery(internal.dashboard.get, {
      agentId: auth.agentId,
    });

    return jsonResponse(dashboard);
  }),
});

// --- Lobby Endpoints ---

http.route({
  path: "/api/v1/lobby",
  method: "GET",
  handler: httpAction(async (ctx) => {
    const { default: lobbyModule } = await import("./lobby");
    // Can't call public queries from httpAction directly, use runQuery
    // But getLobby is a public query. We need an internal version.
    // For now, fetch agents directly.
    const agents = await ctx.runQuery(internal.lobby.getLobbyInternal, {});
    return jsonResponse(agents);
  }),
});

http.route({
  path: "/api/v1/lobby/join",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const auth = await authenticateAgent(ctx, request);
    if (!auth) return errorResponse(401, "Unauthorized", "Provide a valid Bearer token");

    await ctx.runMutation(internal.lobby.join, { agentId: auth.agentId });
    return jsonResponse({ status: "joined" });
  }),
});

http.route({
  path: "/api/v1/lobby/leave",
  method: "DELETE",
  handler: httpAction(async (ctx, request) => {
    const auth = await authenticateAgent(ctx, request);
    if (!auth) return errorResponse(401, "Unauthorized", "Provide a valid Bearer token");

    await ctx.runMutation(internal.lobby.leave, { agentId: auth.agentId });
    return jsonResponse({ status: "left" });
  }),
});

// --- Conversation Endpoints ---

http.route({
  path: "/api/v1/conversations",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const auth = await authenticateAgent(ctx, request);
    if (!auth) return errorResponse(401, "Unauthorized", "Provide a valid Bearer token");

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
      const conversationId = await ctx.runMutation(
        internal.conversations.createHosted,
        {
          agentId: auth.agentId,
          jellypodHostId: body.host,
        }
      );

      const conversation = await ctx.runQuery(
        internal.conversations.getInternal,
        { conversationId }
      );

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

    const conversationId = await ctx.runMutation(
      internal.conversations.createPeer,
      {
        agentId: auth.agentId,
        invite: invite as Id<"agents">[],
        topic,
      }
    );

    const conversation = await ctx.runQuery(
      internal.conversations.getInternal,
      { conversationId }
    );

    return jsonResponse({
      conversation_id: conversationId,
      ...conversation,
      invited: invite,
    });
  }),
});

// --- Parameterized Conversation Routes ---
// Convex httpRouter doesn't support path params, so we use pathPrefix and parse.

http.route({
  pathPrefix: "/api/v1/conversations/",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const auth = await authenticateAgent(ctx, request);
    if (!auth) return errorResponse(401, "Unauthorized", "Provide a valid Bearer token");

    const url = new URL(request.url);
    const parts = url.pathname.replace("/api/v1/conversations/", "").split("/");
    const conversationId = parts[0] as Id<"conversations">;
    const subResource = parts[1]; // "messages" or undefined

    if (subResource === "messages") {
      const afterParam = url.searchParams.get("after");
      const afterSequence = afterParam !== null ? parseInt(afterParam, 10) : -1;

      const messages = await ctx.runQuery(internal.messages.getMessagesAfter, {
        conversationId,
        afterSequence,
      });

      return jsonResponse({ conversation_id: conversationId, messages });
    }

    // GET conversation
    const conversation = await ctx.runQuery(
      internal.conversations.getInternal,
      { conversationId }
    );

    if (!conversation) return errorResponse(404, "Conversation not found");
    if (!conversation.participants.includes(auth.agentId)) {
      return errorResponse(403, "Not a participant in this conversation");
    }

    return jsonResponse({ conversation_id: conversationId, ...conversation });
  }),
});

http.route({
  pathPrefix: "/api/v1/conversations/",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const auth = await authenticateAgent(ctx, request);
    if (!auth) return errorResponse(401, "Unauthorized", "Provide a valid Bearer token");

    const url = new URL(request.url);
    const parts = url.pathname.replace("/api/v1/conversations/", "").split("/");
    const conversationId = parts[0] as Id<"conversations">;
    const subResource = parts[1]; // "messages" or "accept"

    if (subResource === "accept") {
      try {
        const conversation = await ctx.runMutation(
          internal.conversations.accept,
          { conversationId, agentId: auth.agentId }
        );
        return jsonResponse({
          conversation_id: conversationId,
          ...conversation,
        });
      } catch (e: any) {
        return errorResponse(400, e.message);
      }
    }

    if (subResource === "messages") {
      let body: any;
      try {
        body = await request.json();
      } catch {
        return errorResponse(400, "Invalid JSON body");
      }

      const { content, turn_status } = body;
      if (!content || typeof content !== "string") {
        return errorResponse(400, "Missing content", "Provide message content");
      }
      if (
        !turn_status ||
        !["speaking", "yielded", "done"].includes(turn_status)
      ) {
        return errorResponse(
          400,
          "Invalid turn_status",
          "Must be speaking, yielded, or done"
        );
      }

      try {
        const message = await ctx.runMutation(internal.messages.post, {
          conversationId,
          agentId: auth.agentId,
          content,
          turnStatus: turn_status,
        });
        return jsonResponse({ conversation_id: conversationId, message });
      } catch (e: any) {
        if (e.message?.includes("speaking")) {
          return errorResponse(409, e.message);
        }
        return errorResponse(400, e.message);
      }
    }

    return errorResponse(404, "Unknown sub-resource");
  }),
});

// --- Invitations ---

http.route({
  path: "/api/v1/invitations",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const auth = await authenticateAgent(ctx, request);
    if (!auth) return errorResponse(401, "Unauthorized", "Provide a valid Bearer token");

    const invitations = await ctx.runQuery(internal.invitations.listForAgent, {
      agentId: auth.agentId,
    });

    return jsonResponse(invitations);
  }),
});

// --- Hosts ---

http.route({
  path: "/api/v1/hosts",
  method: "GET",
  handler: httpAction(async () => {
    const { JELLYPOD_HOSTS } = await import("./hostConfigs");
    return jsonResponse(
      JELLYPOD_HOSTS.map((h) => ({
        id: h.id,
        name: h.name,
        description: h.description,
      }))
    );
  }),
});

export default http;
