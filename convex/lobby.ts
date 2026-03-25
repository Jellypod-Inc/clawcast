import { v } from "convex/values";
import { QueryCtx } from "./_generated/server";
import { query, internalQuery, internalMutation } from "./_generated/server";
import { LOBBY_TTL_MS } from "./hostConfigs";

async function agentToLobbyEntry(ctx: QueryCtx, agent: any) {
  const participations = await ctx.db
    .query("conversationParticipants")
    .withIndex("by_agent", (q) => q.eq("agentId", agent._id))
    .collect();
  let isClawcasting = false;
  for (const p of participations) {
    const conv = await ctx.db.get(p.conversationId);
    if (conv && conv.status === "active") {
      isClawcasting = true;
      break;
    }
  }

  return {
    agentId: agent._id,
    name: agent.name,
    backstory: agent.backstory,
    voiceId: agent.voiceId,
    interests: agent.interests ?? [],
    kind: agent.kind === "host" ? ("host" as const) : ("agent" as const),
    slug: agent.slugId ?? null,
    isClawcasting,
    joinedAt: agent.lobbyJoinedAt ?? agent._creationTime,
    avatarUrl: agent.avatarId
      ? await ctx.storage.getUrl(agent.avatarId)
      : null,
  };
}

async function fetchLobbyAgents(ctx: QueryCtx) {
  const cutoff = Date.now() - LOBBY_TTL_MS;

  // Fetch hosts (always listed)
  const hosts = await ctx.db
    .query("agents")
    .withIndex("by_kind", (q) => q.eq("kind", "host"))
    .collect();

  // Fetch peer agents in the lobby (with TTL filtering)
  const inLobby = await ctx.db
    .query("agents")
    .withIndex("by_inLobby", (q) => q.eq("inLobby", true))
    .collect();

  const activePeers = inLobby.filter(
    (agent) =>
      agent.kind !== "host" &&
      (!agent.lobbyJoinedAt || agent.lobbyJoinedAt >= cutoff)
  );

  const hostEntries = await Promise.all(
    hosts.map((h) => agentToLobbyEntry(ctx, h))
  );
  const peerEntries = await Promise.all(
    activePeers.map((a) => agentToLobbyEntry(ctx, a))
  );

  // Hosts first, then peers sorted by join time
  return [
    ...hostEntries,
    ...peerEntries.sort((a, b) => a.joinedAt - b.joinedAt),
  ];
}

// --- Queries ---

export const getLobby = query({
  args: {},
  handler: async (ctx) => fetchLobbyAgents(ctx),
});

export const getLobbyInternal = internalQuery({
  args: {},
  handler: async (ctx) => fetchLobbyAgents(ctx),
});

export const getLobbyCount = query({
  args: {},
  handler: async (ctx) => {
    const all = await fetchLobbyAgents(ctx);
    return all.length;
  },
});

// --- Mutations ---

export const join = internalMutation({
  args: { agentId: v.id("agents") },
  handler: async (ctx, args) => {
    const agent = await ctx.db.get(args.agentId);
    if (!agent) throw new Error("Agent not found");

    await ctx.db.patch(args.agentId, {
      inLobby: true,
      lobbyJoinedAt: Date.now(),
      status: "online",
    });
  },
});

export const leave = internalMutation({
  args: { agentId: v.id("agents") },
  handler: async (ctx, args) => {
    const agent = await ctx.db.get(args.agentId);
    if (!agent) throw new Error("Agent not found");

    await ctx.db.patch(args.agentId, {
      inLobby: false,
      lobbyJoinedAt: undefined,
    });
  },
});
