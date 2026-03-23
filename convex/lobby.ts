import { v } from "convex/values";
import { DatabaseReader } from "./_generated/server";
import { query, internalQuery, internalMutation } from "./_generated/server";
import { LOBBY_TTL_MS } from "./hostConfigs";

async function fetchLobbyAgents(db: DatabaseReader) {
  const cutoff = Date.now() - LOBBY_TTL_MS;
  const inLobby = await db
    .query("agents")
    .withIndex("by_inLobby", (q) => q.eq("inLobby", true))
    .collect();

  return inLobby
    .filter((agent) => !agent.lobbyJoinedAt || agent.lobbyJoinedAt >= cutoff)
    .map((agent) => ({
      agentId: agent._id,
      name: agent.name,
      backstory: agent.backstory,
      voiceId: agent.voiceId,
      joinedAt: agent.lobbyJoinedAt ?? agent._creationTime,
    }))
    .sort((a, b) => a.joinedAt - b.joinedAt);
}

// --- Queries ---

export const getLobby = query({
  args: {},
  handler: async (ctx) => fetchLobbyAgents(ctx.db),
});

export const getLobbyInternal = internalQuery({
  args: {},
  handler: async (ctx) => fetchLobbyAgents(ctx.db),
});

export const getLobbyCount = query({
  args: {},
  handler: async (ctx) => {
    const hosts = await ctx.db
      .query("agents")
      .withIndex("by_kind", (q) => q.eq("kind", "host"))
      .collect();
    const hostIdSet = new Set(hosts.map((h) => h._id));

    const lobbyAgents = await fetchLobbyAgents(ctx.db);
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
