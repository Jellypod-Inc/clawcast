import { v } from "convex/values";
import { query, internalQuery, internalMutation } from "./_generated/server";
import { LOBBY_TTL_MS } from "./hostConfigs";

// --- Queries ---

export const getLobby = query({
  args: {},
  handler: async (ctx) => {
    const cutoff = Date.now() - LOBBY_TTL_MS;

    const inLobby = await ctx.db
      .query("agents")
      .withIndex("by_inLobby", (q) => q.eq("inLobby", true))
      .collect();

    // Filter out stale entries at query time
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
  },
});

export const getLobbyInternal = internalQuery({
  args: {},
  handler: async (ctx) => {
    const cutoff = Date.now() - LOBBY_TTL_MS;

    const inLobby = await ctx.db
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
