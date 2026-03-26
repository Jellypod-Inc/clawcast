import { v } from "convex/values";
import {
  query,
  internalQuery,
  internalMutation,
} from "./_generated/server";
import { CONVERSATION_REFUND } from "./shells";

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
            status: row.leftAt ? "left" as const : "active" as const,
          };
        })
      );

      return { ...conversation, resolvedParticipants };
    }

    return null;
  },
});

export const get = internalQuery({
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
              status: row.leftAt ? "left" as const : "active" as const,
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

export const getWithParticipants = query({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, args) => {
    const conversation = await ctx.db.get(args.conversationId);
    if (!conversation) return null;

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
          status: row.leftAt ? ("left" as const) : ("active" as const),
        };
      })
    );

    return { ...conversation, resolvedParticipants };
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

export const abandonConversation = internalMutation({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, args) => {
    const conversation = await ctx.db.get(args.conversationId);
    if (!conversation || conversation.status === "completed") return;

    // Refund shells to the initiator
    const initiator = await ctx.db.get(conversation.initiator);
    if (initiator && initiator.kind !== "host") {
      await ctx.db.patch(conversation.initiator, {
        shells: initiator.shells + CONVERSATION_REFUND,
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
