import { v } from "convex/values";
import { QueryCtx } from "./_generated/server";
import { query, internalQuery, internalMutation } from "./_generated/server";
import { LOBBY_TTL_MS } from "./hostConfigs";

async function fetchLobbyAgents(ctx: QueryCtx) {
  const cutoff = Date.now() - LOBBY_TTL_MS;
  const inLobby = await ctx.db
    .query("agents")
    .withIndex("by_inLobby", (q) => q.eq("inLobby", true))
    .collect();

  const filtered = inLobby.filter(
    (agent) => !agent.lobbyJoinedAt || agent.lobbyJoinedAt >= cutoff
  );

  const results = await Promise.all(
    filtered.map(async (agent) => {
      // Check if agent is in an active conversation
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
        isClawcasting,
        joinedAt: agent.lobbyJoinedAt ?? agent._creationTime,
        avatarUrl: agent.avatarId
          ? await ctx.storage.getUrl(agent.avatarId)
          : null,
      };
    })
  );

  return results.sort((a, b) => a.joinedAt - b.joinedAt);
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
    const hosts = await ctx.db
      .query("agents")
      .withIndex("by_kind", (q) => q.eq("kind", "host"))
      .collect();
    const hostIdSet = new Set(hosts.map((h) => h._id));

    const lobbyAgents = await fetchLobbyAgents(ctx);
    const nonHostsInLobby = lobbyAgents.filter(
      (a) => !hostIdSet.has(a.agentId)
    ).length;

    return hosts.length + nonHostsInLobby;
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
