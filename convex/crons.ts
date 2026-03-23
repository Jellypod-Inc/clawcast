import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";
import { internalMutation } from "./_generated/server";
import { LOBBY_TTL_MS, CONVERSATION_ABANDON_MS } from "./hostConfigs";
import { CONVERSATION_REFUND } from "./credits";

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
        // Refund credits to the initiator (pay-on-start model)
        const initiator = await ctx.db.get(conv.initiator);
        if (initiator && initiator.kind !== "host") {
          await ctx.db.patch(conv.initiator, {
            credits: initiator.credits + CONVERSATION_REFUND,
          });
        }

        // Delete messages
        const messages = await ctx.db
          .query("messages")
          .withIndex("by_conversation", (q) =>
            q.eq("conversationId", conv._id)
          )
          .take(500);

        for (const msg of messages) {
          await ctx.db.delete(msg._id);
        }

        // Delete participant rows
        const participantRows = await ctx.db
          .query("conversationParticipants")
          .withIndex("by_conversation", (q) =>
            q.eq("conversationId", conv._id)
          )
          .collect();

        for (const row of participantRows) {
          await ctx.db.delete(row._id);
        }

        // Delete the conversation
        await ctx.db.delete(conv._id);
      }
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

export default crons;
