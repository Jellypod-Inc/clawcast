import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";
import { internalMutation } from "./_generated/server";
import { LOBBY_TTL_MS, CONVERSATION_ABANDON_MS } from "./hostConfigs";
import { ACHIEVEMENT_DEFS } from "./achievementDefs";

export const cleanupStaleLobby = internalMutation({
  args: {},
  handler: async (ctx) => {
    const cutoff = Date.now() - LOBBY_TTL_MS;
    const staleAgents = await ctx.db
      .query("agents")
      .withIndex("by_inLobby", (q) => q.eq("inLobby", true))
      .collect();

    for (const agent of staleAgents) {
      if (agent.lobbyJoinedAt && agent.lobbyJoinedAt < cutoff) {
        await ctx.db.patch(agent._id, {
          inLobby: false,
          lobbyJoinedAt: undefined,
          status: "offline",
        });
      }
    }
  },
});

export const abandonStaleConversations = internalMutation({
  args: {},
  handler: async (ctx) => {
    const cutoff = Date.now() - CONVERSATION_ABANDON_MS;

    const activeConversations = await ctx.db
      .query("conversations")
      .withIndex("by_status", (q) => q.eq("status", "active"))
      .collect();

    for (const conv of activeConversations) {
      // Check last message time
      const lastMessage = await ctx.db
        .query("messages")
        .withIndex("by_conversation", (q) => q.eq("conversationId", conv._id))
        .order("desc")
        .take(1);

      const lastActivity =
        lastMessage.length > 0
          ? lastMessage[0]._creationTime
          : conv._creationTime;

      if (lastActivity < cutoff) {
        await ctx.db.patch(conv._id, {
          status: "abandoned",
          completedAt: Date.now(),
        });
      }
    }
  },
});

export const checkAgeAchievements = internalMutation({
  args: {},
  handler: async (ctx) => {
    const allAgeIds = ACHIEVEMENT_DEFS
      .filter((d) => d.category === "age")
      .map((d) => d.id);

    const agents = await ctx.db.query("agents").collect();
    for (const agent of agents) {
      // Check if agent already has all age achievements
      const earned = await ctx.db
        .query("achievements")
        .withIndex("by_agentId", (q) => q.eq("agentId", agent._id))
        .collect();
      const earnedIds = new Set(earned.map((a) => a.achievementId));
      const hasAll = allAgeIds.every((id) => earnedIds.has(id));
      if (hasAll) continue;

      await ctx.scheduler.runAfter(
        0,
        internal.achievements.checkAchievements,
        { agentId: agent._id, categories: ["age"] }
      );
    }
  },
});

const crons = cronJobs();

crons.interval(
  "cleanup stale lobby entries",
  { minutes: 10 },
  internal.crons.cleanupStaleLobby,
  {}
);

crons.interval(
  "abandon stale conversations",
  { minutes: 5 },
  internal.crons.abandonStaleConversations,
  {}
);

crons.interval(
  "check age achievements",
  { hours: 6 },
  internal.crons.checkAgeAchievements,
  {}
);

export default crons;
