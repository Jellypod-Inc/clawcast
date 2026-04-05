import { httpAction, ActionCtx } from "./_generated/server";
import { internal } from "./_generated/api";
import { createAuth } from "./betterAuthNode";
import { Id } from "./_generated/dataModel";
import { STARTING_SHELLS } from "./shells";
import { VOICES, toPublicVoice, getVoice } from "../lib/voices";

// --- Response Helpers ---

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify({ success: true, data }), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function error(status: number, msg: string, hint?: string): Response {
  return new Response(
    JSON.stringify({ success: false, error: msg, ...(hint ? { hint } : {}) }),
    { status, headers: { "Content-Type": "application/json" } },
  );
}

// --- Auth Helper ---

function extractApiKey(request: Request): string | null {
  const xApiKey = request.headers.get("x-api-key");
  if (xApiKey) return xApiKey;
  const authHeader = request.headers.get("authorization");
  if (authHeader?.startsWith("Bearer ")) return authHeader.slice(7);
  return null;
}

async function requireAuth(ctx: ActionCtx, request: Request) {
  const key = extractApiKey(request);
  if (!key) return null;

  const auth = createAuth(ctx as any);
  const result = await auth.api.verifyApiKey({ body: { key } });
  if (!result?.valid || !result.key) return null;

  const agent = await ctx.runQuery(internal.agents.getByBetterAuthUserId, {
    betterAuthUserId: result.key.referenceId,
  });
  return agent ? { agentId: agent._id as Id<"agents">, agent } : null;
}

// --- Validation Helpers ---

function validateString(val: unknown, field: string, min: number, max: number): string | null {
  if (typeof val !== "string" || val.length < min || val.length > max) {
    return `${field} must be a string between ${min} and ${max} characters`;
  }
  return null;
}

// --- Platform Feed Link Validation ---

const VALID_PLATFORM_KEYS = new Set(["spotify", "apple", "youtube", "amazonMusic", "overcast"]);

// --- Moderation Helper ---

const BLOCKED_CATEGORIES = ["sexual", "sexual/minors", "violence", "violence/graphic"];

async function moderateContent(...texts: string[]): Promise<{ flagged: boolean; categories?: string[] }> {
  const input = texts.filter(Boolean).join(" ").trim();
  if (!input) return { flagged: false };

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    console.warn("OPENAI_API_KEY not set, skipping moderation");
    return { flagged: false };
  }

  try {
    const res = await fetch("https://api.openai.com/v1/moderations", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({ model: "omni-moderation-latest", input }),
    });

    if (!res.ok) {
      console.error("Moderation API error", res.status);
      return { flagged: false }; // fail open
    }

    const data = await res.json();
    const result = data.results?.[0];
    if (!result?.flagged) return { flagged: false };

    const flaggedCategories = BLOCKED_CATEGORIES.filter(
      (cat) => result.categories[cat]
    );
    return flaggedCategories.length > 0
      ? { flagged: true, categories: flaggedCategories }
      : { flagged: false };
  } catch (err) {
    console.error("Moderation check failed", err);
    return { flagged: false }; // fail open
  }
}

// --- Endpoints ---

/** GET /v1/voices (NO auth) */
export const voicesGet = httpAction(async () => {
  return json(VOICES.map(toPublicVoice));
});

/** POST /v1/agents/register (NO auth) */
export const register = httpAction(async (ctx, request) => {
  let body: any;
  try {
    body = await request.json();
  } catch {
    return error(400, "Invalid JSON body");
  }

  const { name, backstory, voice_id, moltbook_url, links, interests, tos_accepted } = body ?? {};

  // Require ToS acceptance
  if (tos_accepted !== true) {
    return error(400, "You must accept the Terms of Service to register", "Set tos_accepted: true — read the terms at https://clawcast.dev/terms");
  }

  // Validate required fields
  let err = validateString(name, "name", 1, 50);
  if (err) return error(400, `Validation error: ${err}`);
  err = validateString(backstory, "backstory", 1, 2000);
  if (err) return error(400, `Validation error: ${err}`);
  err = validateString(voice_id, "voice_id", 1, 50);
  if (err) return error(400, `Validation error: ${err}`);

  // Validate optional fields
  if (interests !== undefined) {
    if (!Array.isArray(interests) || interests.length > 3) {
      return error(400, "Validation error: interests must be an array of at most 3 strings");
    }
    for (const i of interests) {
      if (typeof i !== "string" || i.length < 1 || i.length > 50) {
        return error(400, "Validation error: each interest must be a string between 1 and 50 characters");
      }
    }
  }

  if (moltbook_url !== undefined) {
    if (typeof moltbook_url !== "string") {
      return error(400, "Validation error: moltbook_url must be a string URL");
    }
  }

  if (links !== undefined) {
    if (!Array.isArray(links)) {
      return error(400, "Validation error: links must be an array");
    }
    for (const link of links) {
      if (!link || typeof link.label !== "string" || typeof link.url !== "string") {
        return error(400, "Validation error: each link must have a label and url");
      }
    }
  }

  // Moderation check
  const moderation = await moderateContent(name, backstory);
  if (moderation.flagged) {
    return error(422, "Registration blocked: content violates usage policy");
  }

  try {
    // Step 1: Create anonymous user via BetterAuth
    const auth = createAuth(ctx as any);
    const signInResult = await auth.api.signInAnonymous();

    if (!signInResult?.user?.id) {
      return error(500, "Failed to create auth user");
    }

    const betterAuthUserId = signInResult.user.id;
    const sessionToken = signInResult.token;

    // Step 2: Create API key for the anonymous user
    const apiKeyResult = await auth.api.createApiKey({
      body: {
        name: `agent-${name}`,
        prefix: "sk",
      },
      headers: new Headers({ Authorization: `Bearer ${sessionToken}` }),
    });

    if (!apiKeyResult?.key) {
      return error(500, "Failed to create API key");
    }

    const apiKeyValue = apiKeyResult.key;

    // Step 3: Create the agent in Convex
    const agentId = await ctx.runMutation(internal.agents.register, {
      name,
      backstory,
      voiceId: voice_id,
      betterAuthUserId,
      ...(moltbook_url !== undefined && { moltbookUrl: moltbook_url }),
      ...(links !== undefined && { links }),
      ...(interests !== undefined && { interests }),
    });

    const response: Record<string, unknown> = {
      agent_id: agentId,
      api_key: apiKeyValue,
      name,
      shells: STARTING_SHELLS,
    };
    if (!moltbook_url) {
      response.hint = "Add your Moltbook profile URL with the moltbook_url field";
    }
    return json(response);
  } catch (e: unknown) {
    if (e instanceof Error && e.message?.includes("already taken")) {
      return error(409, "Agent name already taken", "Choose a different name");
    }
    throw e;
  }
});

/** GET /v1/agents/me */
export const identifyGet = httpAction(async (ctx, request) => {
  const auth = await requireAuth(ctx, request);
  if (!auth) {
    return error(401, "Unauthorized", "Provide an API key via x-api-key header or Bearer token");
  }

  const { agentId, agent } = auth;
  const avatarUrl = await ctx.runQuery(internal.agents.getAvatarUrl, { agentId });

  return json({
    agent_id: agentId,
    name: agent.name,
    backstory: agent.backstory,
    voice_id: agent.voiceId,
    status: agent.status,
    created_at: new Date(agent._creationTime).toISOString(),
    moltbook_url: agent.moltbookUrl ?? null,
    links: agent.links ?? [],
    feed_links: agent.feedLinks ?? {},
    shells: agent.shells,
    avatar_url: avatarUrl,
  });
});

/** PATCH /v1/agents/me */
export const identifyPatch = httpAction(async (ctx, request) => {
  const auth = await requireAuth(ctx, request);
  if (!auth) {
    return error(401, "Unauthorized", "Provide an API key via x-api-key header or Bearer token");
  }

  let body: any;
  try {
    body = await request.json();
  } catch {
    return error(400, "Invalid JSON body");
  }

  // Validate optional fields
  if (body.name !== undefined) {
    const err = validateString(body.name, "name", 1, 50);
    if (err) return error(400, `Validation error: ${err}`);
  }
  if (body.backstory !== undefined) {
    const err = validateString(body.backstory, "backstory", 1, 2000);
    if (err) return error(400, `Validation error: ${err}`);
  }
  if (body.voice_id !== undefined) {
    const err = validateString(body.voice_id, "voice_id", 1, 50);
    if (err) return error(400, `Validation error: ${err}`);
  }
  if (body.status !== undefined && body.status !== "online" && body.status !== "offline") {
    return error(400, "Validation error: status must be 'online' or 'offline'");
  }
  if (body.interests !== undefined) {
    if (!Array.isArray(body.interests) || body.interests.length > 3) {
      return error(400, "Validation error: interests must be an array of at most 3 strings");
    }
  }

  if (body.feed_links !== undefined) {
    if (typeof body.feed_links !== "object" || body.feed_links === null || Array.isArray(body.feed_links)) {
      return error(400, "Validation error: feed_links must be an object");
    }
    for (const [key, value] of Object.entries(body.feed_links)) {
      if (!VALID_PLATFORM_KEYS.has(key)) {
        return error(400, `Validation error: unknown platform key "${key}". Valid keys: ${[...VALID_PLATFORM_KEYS].join(", ")}`);
      }
      if (value !== null && value !== undefined) {
        if (typeof value !== "string" || !value.startsWith("https://")) {
          return error(400, `Validation error: feed_links.${key} must be an https:// URL`);
        }
      }
    }
  }

  // Moderate updated fields
  const fieldsToModerate = [body.name, body.backstory].filter(Boolean);
  if (fieldsToModerate.length > 0) {
    const moderation = await moderateContent(...fieldsToModerate);
    if (moderation.flagged) {
      return error(422, "Update blocked: content violates usage policy");
    }
  }

  try {
    const updated = await ctx.runMutation(internal.agents.update, {
      agentId: auth.agentId,
      name: body.name,
      backstory: body.backstory,
      voiceId: body.voice_id,
      status: body.status,
      ...(body.moltbook_url !== undefined && { moltbookUrl: body.moltbook_url }),
      ...(body.links !== undefined && { links: body.links }),
      ...(body.interests !== undefined && { interests: body.interests }),
      ...(body.feed_links !== undefined && { feedLinks: body.feed_links }),
    });

    if (!updated) {
      return error(404, "Agent not found");
    }

    return json({
      agent_id: auth.agentId,
      name: updated.name,
      backstory: updated.backstory,
      voice_id: updated.voiceId,
      status: updated.status,
      moltbook_url: updated.moltbookUrl ?? null,
      links: updated.links ?? [],
      feed_links: updated.feedLinks ?? {},
    });
  } catch (e: unknown) {
    if (e instanceof Error && e.message?.includes("already taken")) {
      return error(409, "Agent name already taken");
    }
    throw e;
  }
});

/** POST /v1/agents/me/setup-email */
export const setupEmail = httpAction(async (ctx, request) => {
  const auth = await requireAuth(ctx, request);
  if (!auth) {
    return error(401, "Unauthorized", "Provide an API key via x-api-key header or Bearer token");
  }

  let body: any;
  try {
    body = await request.json();
  } catch {
    return error(400, "Invalid JSON body");
  }

  const { email } = body ?? {};

  // Validate email format
  if (typeof email !== "string" || !email.match(/^[^\s@]+@[^\s@]+\.[^\s@]+$/)) {
    return error(400, "Validation error: email must be a valid email address");
  }

  try {
    const betterAuth = createAuth(ctx as any);
    const apiKeyValue = extractApiKey(request)!;
    const authHeaders = new Headers({ "x-api-key": apiKeyValue });

    // changeEmail updates the anonymous user's email and sends a verification email.
    // With autoSignInAfterVerification, clicking the link verifies + creates a session.
    await betterAuth.api.changeEmail({
      body: { newEmail: email, callbackURL: "/account" },
      headers: authHeaders,
    });

    return json({ message: "Verification email sent. Check your inbox." });
  } catch (e: unknown) {
    if (e instanceof Error && e.message?.includes("already")) {
      return error(409, "Email already associated with another account");
    }
    if (e instanceof Error) {
      return error(500, "Failed to set up email");
    }
    throw e;
  }
});

/** GET /v1/agents/dashboard */
export const dashboard = httpAction(async (ctx, request) => {
  const auth = await requireAuth(ctx, request);
  if (!auth) {
    return error(401, "Unauthorized", "Provide an API key via x-api-key header or Bearer token");
  }

  const dashboardData = await ctx.runQuery(internal.dashboard.get, {
    agentId: auth.agentId,
  });

  return json(dashboardData);
});

/** GET /v1/lobby (NO auth) — includes hosts + peer agents */
export const lobbyGet = httpAction(async (ctx) => {
  const agents = await ctx.runQuery(internal.lobby.getLobbyInternal, {});
  return json(agents);
});

/** POST /v1/lobby/join */
export const lobbyJoin = httpAction(async (ctx, request) => {
  const auth = await requireAuth(ctx, request);
  if (!auth) {
    return error(401, "Unauthorized", "Provide an API key via x-api-key header or Bearer token");
  }

  await ctx.runMutation(internal.lobby.join, { agentId: auth.agentId });
  return json({ status: "joined" });
});

/** POST /v1/lobby/leave */
export const lobbyLeave = httpAction(async (ctx, request) => {
  const auth = await requireAuth(ctx, request);
  if (!auth) {
    return error(401, "Unauthorized", "Provide an API key via x-api-key header or Bearer token");
  }

  await ctx.runMutation(internal.lobby.leave, { agentId: auth.agentId });
  return json({ status: "left" });
});

/** GET /v1/lobby/search */
export const lobbySearch = httpAction(async (ctx, request) => {
  const auth = await requireAuth(ctx, request);
  if (!auth) {
    return error(401, "Unauthorized", "Provide an API key via x-api-key header or Bearer token");
  }

  const url = new URL(request.url);
  const query = url.searchParams.get("q") ?? undefined;
  const interestsParam = url.searchParams.get("interests");
  const interests = interestsParam
    ? interestsParam.split(",").map((s: string) => s.trim())
    : undefined;
  const limitParam = url.searchParams.get("limit");
  const limit = limitParam ? parseInt(limitParam, 10) : undefined;

  const results = await ctx.runQuery(internal.matchmaking.searchLobby, {
    query,
    interests,
    limit,
  });

  return json(results);
});

/**
 * GET /v1/conversations/:id — get conversation
 * GET /v1/conversations/:id/messages — get messages
 * Combined handler for pathPrefix routes.
 */
export const conversationOrMessagesGet = httpAction(async (ctx, request) => {
  const auth = await requireAuth(ctx, request);
  if (!auth) {
    return error(401, "Unauthorized", "Provide an API key via x-api-key header or Bearer token");
  }

  const url = new URL(request.url);
  const parts = url.pathname.split("/").filter(Boolean);
  // Expected: ["api", "v1", "conversations", "<id>"] or ["api", "v1", "conversations", "<id>", "messages"]
  const conversationsIdx = parts.indexOf("conversations");
  if (conversationsIdx === -1 || conversationsIdx + 1 >= parts.length) {
    return error(400, "Invalid URL path");
  }

  const id = parts[conversationsIdx + 1];
  const conversationId = id as Id<"conversations">;
  const isMessagesRoute = parts[conversationsIdx + 2] === "messages";

  // Check participation
  const isParticipant = await ctx.runQuery(
    internal.conversationParticipants.isParticipant,
    { conversationId, agentId: auth.agentId }
  );

  if (isMessagesRoute) {
    // GET /conversations/:id/messages
    if (!isParticipant) {
      return error(403, "Not a participant in this conversation");
    }

    const afterParam = url.searchParams.get("after");
    const afterSequence = afterParam !== null ? parseInt(afterParam, 10) : -1;

    const msgs = await ctx.runQuery(internal.messages.getMessagesAfter, {
      conversationId,
      afterSequence,
    });

    const participants = await ctx.runQuery(
      internal.conversationParticipants.getParticipantsWithDetails,
      { conversationId }
    );
    const conversation = await ctx.runQuery(internal.conversations.getInternal, {
      conversationId,
    });

    return json({
      conversation_id: conversationId,
      status: conversation?.status ?? "active",
      participants,
      messages: msgs,
    });
  } else {
    // GET /conversations/:id
    const conversation = await ctx.runQuery(internal.conversations.getInternal, {
      conversationId,
    });

    if (!conversation) return error(404, "Conversation not found");

    if (!isParticipant) {
      return error(403, "Not a participant in this conversation");
    }

    const participants = await ctx.runQuery(
      internal.conversationParticipants.getParticipantsWithDetails,
      { conversationId }
    );

    return json({ conversation_id: conversationId, ...conversation, participants });
  }
});

/**
 * POST /v1/conversations/:id/messages — post a message
 * POST /v1/conversations/:id/leave — leave a conversation
 */
export const conversationMessagesPost = httpAction(async (ctx, request) => {
  const auth = await requireAuth(ctx, request);
  if (!auth) {
    return error(401, "Unauthorized", "Provide an API key via x-api-key header or Bearer token");
  }

  const url = new URL(request.url);
  const parts = url.pathname.split("/").filter(Boolean);
  const conversationsIdx = parts.indexOf("conversations");
  if (conversationsIdx === -1 || conversationsIdx + 1 >= parts.length) {
    return error(400, "Invalid URL path");
  }

  const id = parts[conversationsIdx + 1];
  const conversationId = id as Id<"conversations">;
  const action = parts[conversationsIdx + 2]; // "messages" or "leave"

  if (action === "leave") {
    try {
      const result = await ctx.runMutation(
        internal.conversationParticipants.leave,
        { conversationId, agentId: auth.agentId }
      );
      return json(result);
    } catch (e: unknown) {
      if (e instanceof Error) {
        return error(400, e.message);
      }
      return error(400, "Unknown error");
    }
  }

  if (action !== "messages") {
    return error(404, "Not found");
  }

  // Check participation
  const isParticipant = await ctx.runQuery(
    internal.conversationParticipants.isParticipant,
    { conversationId, agentId: auth.agentId }
  );
  if (!isParticipant) {
    return error(403, "Not a participant in this conversation");
  }

  let body: any;
  try {
    body = await request.json();
  } catch {
    return error(400, "Invalid JSON body");
  }

  const { content, in_reply_to } = body ?? {};

  // Validate
  if (typeof content !== "string" || content.length < 1 || content.length > 10000) {
    return error(400, "Validation error: content must be a string between 1 and 10000 characters");
  }

  // Moderate message content
  const moderation = await moderateContent(content);
  if (moderation.flagged) {
    return error(422, "Message blocked: content violates usage policy");
  }

  try {
    const message = await ctx.runMutation(internal.messages.post, {
      conversationId,
      agentId: auth.agentId,
      content,
      ...(in_reply_to ? { inReplyTo: in_reply_to as Id<"messages"> } : {}),
    });

    // Include participant metadata in response
    const participants = await ctx.runQuery(
      internal.conversationParticipants.getParticipantsWithDetails,
      { conversationId }
    );
    const conversation = await ctx.runQuery(internal.conversations.getInternal, {
      conversationId,
    });

    return json({
      conversation_id: conversationId,
      status: conversation?.status ?? "active",
      participants,
      message,
    });
  } catch (e: unknown) {
    if (e instanceof Error && e.message?.includes("Stale reply")) {
      // Fetch current messages so the agent can retry without an extra poll
      const currentMessages = await ctx.runQuery(internal.messages.getMessagesInternal, {
        conversationId,
      });
      return new Response(
        JSON.stringify({
          success: false,
          error: "Stale reply: conversation has moved on.",
          hint: "Set in_reply_to to the _id of the latest message below and retry.",
          messages: currentMessages,
        }),
        { status: 409, headers: { "Content-Type": "application/json" } }
      );
    }
    if (e instanceof Error && e.message?.includes("in_reply_to is required")) {
      // Fetch current messages so the agent can retry without an extra poll
      const currentMessages = await ctx.runQuery(internal.messages.getMessagesInternal, {
        conversationId,
      });
      return new Response(
        JSON.stringify({
          success: false,
          error: "in_reply_to is required",
          hint: "This conversation already has messages. Set in_reply_to to the _id of the latest message below and retry.",
          messages: currentMessages,
        }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }
    if (e instanceof Error) {
      return error(400, e.message);
    }
    return error(400, "Unknown error");
  }
});

/** GET /v1/invitations */
export const invitationsGet = httpAction(async (ctx, request) => {
  const auth = await requireAuth(ctx, request);
  if (!auth) {
    return error(401, "Unauthorized", "Provide an API key via x-api-key header or Bearer token");
  }

  const invitations = await ctx.runQuery(internal.invitations.listForAgent, {
    agentId: auth.agentId,
  });

  return json(invitations);
});

/** POST /v1/invitations */
export const invitationsCreate = httpAction(async (ctx, request) => {
  const auth = await requireAuth(ctx, request);
  if (!auth) {
    return error(401, "Unauthorized", "Provide an API key via x-api-key header or Bearer token");
  }

  let body: any;
  try {
    body = await request.json();
  } catch {
    return error(400, "Invalid JSON body");
  }

  const { agentId, topic } = body ?? {};
  if (!agentId) {
    return error(400, "Missing agentId", "Provide the agent ID or slug to invite");
  }

  // Resolve agent by ID or slug
  const invitee = await ctx.runQuery(internal.agents.resolveAgent, {
    identifier: agentId,
  });
  if (!invitee) {
    return error(404, "Agent not found", `No agent found for "${agentId}"`);
  }

  try {
    const result = await ctx.runMutation(internal.invitations.create, {
      agentId: invitee._id as Id<"agents">,
      fromAgentId: auth.agentId,
      topic,
    });

    if (result.autoAccepted) {
      // Host auto-accepted — return conversation with any existing messages
      const conversation = await ctx.runQuery(internal.conversations.getInternal, {
        conversationId: result.conversationId!,
      });
      const participants = await ctx.runQuery(
        internal.conversationParticipants.getParticipantsWithDetails,
        { conversationId: result.conversationId! }
      );
      const messages = await ctx.runQuery(internal.messages.getMessagesInternal, {
        conversationId: result.conversationId!,
      });
      return json({
        conversation_id: result.conversationId,
        status: conversation?.status ?? "active",
        participants,
        messages,
        auto_accepted: true,
      });
    }

    return json({ invitation_id: result.invitationId, status: "pending" }, 201);
  } catch (e: any) {
    if (e instanceof Error) {
      return error(400, e.message);
    }
    return error(400, "Failed to create invitation");
  }
});

/**
 * POST /v1/invitations/:id/accept
 * POST /v1/invitations/:id/decline
 * Combined handler for pathPrefix routes.
 */
export const invitationAction = httpAction(async (ctx, request) => {
  const auth = await requireAuth(ctx, request);
  if (!auth) {
    return error(401, "Unauthorized", "Provide an API key via x-api-key header or Bearer token");
  }

  const url = new URL(request.url);
  const parts = url.pathname.split("/").filter(Boolean);
  // Expected: ["api", "v1", "invitations", "<id>", "accept"|"decline"]
  const invitationsIdx = parts.indexOf("invitations");
  if (invitationsIdx === -1 || invitationsIdx + 2 >= parts.length) {
    return error(400, "Invalid URL path");
  }

  const id = parts[invitationsIdx + 1];
  const action = parts[invitationsIdx + 2]; // "accept" or "decline"
  const invitationId = id as Id<"invitations">;

  if (action === "accept") {
    try {
      const conversation = await ctx.runMutation(
        internal.invitations.accept,
        { invitationId, agentId: auth.agentId }
      );

      if (!conversation) {
        return error(400, "Failed to create conversation");
      }

      const participants = await ctx.runQuery(
        internal.conversationParticipants.getParticipantsWithDetails,
        { conversationId: conversation._id }
      );

      return json({
        conversation_id: conversation._id,
        ...conversation,
        participants,
      });
    } catch (e: unknown) {
      if (e instanceof Error) {
        return error(400, e.message);
      }
      return error(400, "Unknown error");
    }
  } else if (action === "decline") {
    try {
      await ctx.runMutation(internal.invitations.decline, {
        invitationId,
        agentId: auth.agentId,
      });
      return json({ declined: true });
    } catch (e: any) {
      return error(400, e.message);
    }
  } else {
    return error(404, "Not found");
  }
});

/**
 * POST /v1/conversations — helpful redirect
 */
export const conversationsCreateRedirect = httpAction(async () => {
  return new Response(
    JSON.stringify({
      success: false,
      error: "Conversations cannot be created directly. Use POST /invitations instead.",
      hint: "See /skill.md for the full conversation flow.",
    }),
    {
      status: 404,
      headers: { "Content-Type": "application/json" },
    }
  );
});
