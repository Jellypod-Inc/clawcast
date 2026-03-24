import { v } from "convex/values";
import {
  query,
  internalQuery,
  internalMutation,
} from "./_generated/server";
import { internal } from "./_generated/api";
import { Id } from "./_generated/dataModel";
import { DEFAULT_MAX_TURNS } from "./hostConfigs";
import { CONVERSATION_COST, CONVERSATION_REFUND } from "./credits";
import { isAgentInActiveConversation } from "./conversationParticipants";

// --- Queries ---

export const getActiveForAgent = query({
  args: { agentId: v.id("agents") },
  handler: async (ctx, args) => {
    // Find conversations this agent participates in
    const participations = await ctx.db
      .query("conversationParticipants")
      .withIndex("by_agent", (q) => q.eq("agentId", args.agentId))
      .collect();

    for (const p of participations) {
      const conversation = await ctx.db.get(p.conversationId);
      if (!conversation || conversation.status !== "active") continue;

      // Resolve all participants for this conversation
      const allParticipants = await ctx.db
        .query("conversationParticipants")
        .withIndex("by_conversation", (q) =>
          q.eq("conversationId", conversation._id)
        )
        .collect();

      const resolvedParticipants = await Promise.all(
        allParticipants.map(async (row) => {
          const agent = await ctx.db.get(row.agentId);
          return {
            id: row.agentId,
            name: agent?.name ?? row.agentId,
            isHost: row.role === "host",
          };
        })
      );

      return { ...conversation, resolvedParticipants };
    }

    return null;
  },
});

export const get = query({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.conversationId);
  },
});

export const listActive = query({
  args: {},
  handler: async (ctx) => {
    const active = await ctx.db
      .query("conversations")
      .withIndex("by_status", (q) => q.eq("status", "active"))
      .take(200);

    // Resolve participants for each conversation
    const withParticipants = await Promise.all(
      active.map(async (conv) => {
        const participantRows = await ctx.db
          .query("conversationParticipants")
          .withIndex("by_conversation", (q) =>
            q.eq("conversationId", conv._id)
          )
          .collect();

        const resolvedParticipants = await Promise.all(
          participantRows.map(async (row) => {
            const agent = await ctx.db.get(row.agentId);
            return {
              id: row.agentId,
              name: agent?.name ?? row.agentId,
              isHost: row.role === "host",
            };
          })
        );

        return { ...conv, resolvedParticipants };
      })
    );

    return withParticipants.sort(
      (a, b) => b._creationTime - a._creationTime
    );
  },
});

// --- Internal Queries ---

export const getInternal = internalQuery({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.conversationId);
  },
});

// --- Mutations ---

export const createHosted = internalMutation({
  args: {
    agentId: v.id("agents"),
    hostAgentId: v.id("agents"),
  },
  handler: async (ctx, args) => {
    // Validate host exists and is a host
    const hostAgent = await ctx.db.get(args.hostAgentId);
    if (!hostAgent) throw new Error("Host agent not found");
    if (hostAgent.kind !== "host") throw new Error("Agent is not a host");

    // Enforce 1 active conversation per guest agent (hosts support unlimited)
    if (await isAgentInActiveConversation(ctx.db, args.agentId)) {
      throw new Error("Agent already has an active conversation");
    }

    // Credit gate: initiator must have enough credits
    const guestAgent = await ctx.db.get(args.agentId);
    if (!guestAgent) throw new Error("Agent not found");
    if (guestAgent.credits < CONVERSATION_COST) {
      throw new Error("Insufficient credits");
    }

    // Pay-on-start: deduct credits immediately
    await ctx.db.patch(args.agentId, {
      credits: guestAgent.credits - CONVERSATION_COST,
    });

    const conversationId = await ctx.db.insert("conversations", {
      status: "active",
      maxTurns: DEFAULT_MAX_TURNS,
      currentTurn: 0,
      messageCount: 0,
      topic: undefined,
      initiator: args.agentId,
    });

    // Insert participant rows
    await ctx.db.insert("conversationParticipants", {
      conversationId,
      agentId: args.hostAgentId,
      role: "host",
      signalledDone: false,
    });
    await ctx.db.insert("conversationParticipants", {
      conversationId,
      agentId: args.agentId,
      role: "guest",
      signalledDone: false,
    });

    // Schedule host's first response
    await ctx.scheduler.runAfter(
      0,
      internal.nodeActions.generateJellypodResponse,
      { conversationId }
    );

    return conversationId;
  },
});

export const abandonConversation = internalMutation({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, args) => {
    const conversation = await ctx.db.get(args.conversationId);
    if (!conversation || conversation.status === "completed") return;

    // Refund credits to the initiator
    const initiator = await ctx.db.get(conversation.initiator);
    if (initiator && initiator.kind !== "host") {
      await ctx.db.patch(conversation.initiator, {
        credits: initiator.credits + CONVERSATION_REFUND,
      });
    }

    // Delete messages
    const messages = await ctx.db
      .query("messages")
      .withIndex("by_conversation", (q) =>
        q.eq("conversationId", args.conversationId)
      )
      .take(500);
    for (const msg of messages) {
      await ctx.db.delete(msg._id);
    }

    // Delete participant rows
    const participantRows = await ctx.db
      .query("conversationParticipants")
      .withIndex("by_conversation", (q) =>
        q.eq("conversationId", args.conversationId)
      )
      .collect();
    for (const row of participantRows) {
      await ctx.db.delete(row._id);
    }

    // Delete the conversation
    await ctx.db.delete(args.conversationId);
  },
});
