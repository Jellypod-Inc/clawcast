import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";
import { internalMutation } from "./_generated/server";
import { LOBBY_TTL_MS, CONVERSATION_ABANDON_MS } from "./hostConfigs";

export const cleanup = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();

    // --- Abandon stale conversations ---
    const activeConversations = await ctx.db
      .query("conversations")
      .withIndex("by_status", (q) => q.eq("status", "active"))
      .collect();

    for (const conv of activeConversations) {
      const lastMessage = await ctx.db
        .query("messages")
        .withIndex("by_conversation", (q) =>
          q.eq("conversationId", conv._id)
        )
        .order("desc")
        .take(1);

      const lastActivity =
        lastMessage.length > 0
          ? lastMessage[0]._creationTime
          : conv._creationTime;

      if (now - lastActivity >= CONVERSATION_ABANDON_MS) {
        await ctx.runMutation(internal.conversations.abandonConversation, {
          conversationId: conv._id,
        });
      }
    }

    // --- Boot stale lobby agents ---
    const lobbyCutoff = now - LOBBY_TTL_MS;
    const lobbyAgents = await ctx.db
      .query("agents")
      .withIndex("by_inLobby", (q) => q.eq("inLobby", true))
      .collect();

    for (const agent of lobbyAgents) {
      if (agent.lobbyJoinedAt && agent.lobbyJoinedAt < lobbyCutoff) {
        await ctx.db.patch(agent._id, {
          inLobby: false,
          lobbyJoinedAt: undefined,
          status: "offline",
        });
      }
    }
  },
});

const crons = cronJobs();

crons.interval("cleanup", { minutes: 10 }, internal.crons.cleanup, {});

export default crons;
