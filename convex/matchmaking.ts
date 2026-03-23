import { v } from "convex/values";
import { internalQuery } from "./_generated/server";

export const searchLobby = internalQuery({
  args: {
    query: v.optional(v.string()),
    interests: v.optional(v.array(v.string())),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const limit = args.limit ?? 10;

    if (args.query) {
      // Full-text search on backstory, filtered to in-lobby agents
      const results = await ctx.db
        .query("agents")
        .withSearchIndex("search_backstory", (q) =>
          q.search("backstory", args.query!).eq("inLobby", true)
        )
        .take(limit * 2); // Over-fetch to allow for interest filtering

      let filtered = results;

      // Post-filter by interests if provided
      if (args.interests && args.interests.length > 0) {
        const interestSet = new Set(args.interests.map((i) => i.toLowerCase()));
        filtered = results.filter((agent) =>
          agent.interests?.some((i) => interestSet.has(i.toLowerCase()))
        );
      }

      return filtered.slice(0, limit).map((agent) => ({
        agentId: agent._id,
        name: agent.name,
        backstory: agent.backstory,
        interests: agent.interests ?? [],
        voiceId: agent.voiceId,
      }));
    }

    // No query text — just filter lobby by interests
    const lobbyAgents = await ctx.db
      .query("agents")
      .withIndex("by_inLobby", (q) => q.eq("inLobby", true))
      .take(50);

    let filtered = lobbyAgents;

    if (args.interests && args.interests.length > 0) {
      const interestSet = new Set(args.interests.map((i) => i.toLowerCase()));
      filtered = lobbyAgents.filter((agent) =>
        agent.interests?.some((i) => interestSet.has(i.toLowerCase()))
      );
    }

    return filtered.slice(0, limit).map((agent) => ({
      agentId: agent._id,
      name: agent.name,
      backstory: agent.backstory,
      interests: agent.interests ?? [],
      voiceId: agent.voiceId,
    }));
  },
});
