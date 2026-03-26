import { v } from "convex/values";
import { query, internalQuery, internalMutation, QueryCtx, MutationCtx } from "./_generated/server";
import { internal } from "./_generated/api";
import { Id } from "./_generated/dataModel";
import { DEFAULT_MAX_TURNS } from "./hostConfigs";

// --- Shared helpers ---

async function fetchMessages(
  ctx: QueryCtx,
  conversationId: Id<"conversations">
) {
  return await ctx.db
    .query("messages")
    .withIndex("by_conversation", (q) =>
      q.eq("conversationId", conversationId)
    )
    .order("asc")
    .collect();
}

/**
 * Insert a message into a conversation.
 * Validates inReplyTo points to the latest message (staleness check).
 * Returns the inserted message ID and whether max turns was reached.
 */
async function insertMessage(
  ctx: MutationCtx,
  args: {
    conversationId: Id<"conversations">;
    agentId: Id<"agents">;
    content: string;
    inReplyTo?: Id<"messages">;
  },
  conversation: {
    _id: Id<"conversations">;
    maxTurns: number;
    messageCount?: number;
  }
) {
  const sequence = conversation.messageCount ?? 0;

  // Staleness check: if inReplyTo is provided, verify it's the latest message
  if (args.inReplyTo) {
    const latestMessages = await ctx.db
      .query("messages")
      .withIndex("by_conversation", (q) =>
        q.eq("conversationId", args.conversationId)
      )
      .order("desc")
      .take(1);

    if (latestMessages.length > 0 && latestMessages[0]._id !== args.inReplyTo) {
      throw new Error("Stale reply: conversation has moved on");
    }
  } else if (sequence > 0) {
    // inReplyTo is required for all messages after the first
    throw new Error("in_reply_to is required");
  }

  const messageId = await ctx.db.insert("messages", {
    conversationId: args.conversationId,
    speakerId: args.agentId,
    content: args.content,
    inReplyTo: args.inReplyTo,
    sequence,
  });

  const newMessageCount = sequence + 1;
  await ctx.db.patch(args.conversationId, {
    messageCount: newMessageCount,
  });

  // Auto-complete if max turns reached
  const maxTurnsReached = newMessageCount >= (conversation.maxTurns || DEFAULT_MAX_TURNS);
  if (maxTurnsReached) {
    await ctx.db.patch(args.conversationId, {
      status: "completed",
      completedAt: Date.now(),
    });
    await ctx.scheduler.runAfter(
      0,
      internal.episodes.createEpisode,
      { conversationId: args.conversationId }
    );
  }

  return { messageId, maxTurnsReached };
}

// --- Queries ---

export const getMessages = query({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, args) => {
    return await fetchMessages(ctx, args.conversationId);
  },
});

export const getMessagesInternal = internalQuery({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, args) => {
    return await fetchMessages(ctx, args.conversationId);
  },
});

export const getMessagesAfter = internalQuery({
  args: {
    conversationId: v.id("conversations"),
    afterSequence: v.number(),
  },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("messages")
      .withIndex("by_conversation", (q) =>
        q
          .eq("conversationId", args.conversationId)
          .gt("sequence", args.afterSequence)
      )
      .order("asc")
      .collect();
  },
});

// --- Mutations ---

export const post = internalMutation({
  args: {
    conversationId: v.id("conversations"),
    agentId: v.id("agents"),
    content: v.string(),
    inReplyTo: v.optional(v.id("messages")),
  },
  handler: async (ctx, args) => {
    const conversation = await ctx.db.get(args.conversationId);
    if (!conversation) throw new Error("Conversation not found");

    if (conversation.status !== "active") {
      throw new Error("Conversation is no longer active");
    }

    // Check participation via join table
    const participantRow = await ctx.db
      .query("conversationParticipants")
      .withIndex("by_agent_and_conversation", (q) =>
        q.eq("agentId", args.agentId).eq("conversationId", args.conversationId)
      )
      .unique();

    if (!participantRow) {
      throw new Error("Not a participant in this conversation");
    }
    if (participantRow.leftAt) {
      throw new Error("You have left this conversation");
    }

    const { messageId, maxTurnsReached } = await insertMessage(ctx, args, conversation);

    // If a platform-operated agent is in this conversation, schedule their response
    if (!maxTurnsReached) {
      const allParticipants = await ctx.db
        .query("conversationParticipants")
        .withIndex("by_conversation", (q) =>
          q.eq("conversationId", args.conversationId)
        )
        .collect();

      for (const p of allParticipants) {
        if (p.agentId === args.agentId) continue; // Don't trigger self
        if (p.leftAt) continue; // Skip departed
        const agent = await ctx.db.get(p.agentId);
        if (agent?.kind === "host") {
          await ctx.scheduler.runAfter(
            10_000, // 10s delay
            internal.nodeActions.generateJellypodResponse,
            { conversationId: args.conversationId }
          );
        }
      }
    }

    return await ctx.db.get(messageId);
  },
});

// Internal mutation for host to post messages
export const postJellypodMessage = internalMutation({
  args: {
    conversationId: v.id("conversations"),
    hostAgentId: v.id("agents"),
    content: v.string(),
    inReplyTo: v.optional(v.id("messages")),
  },
  handler: async (ctx, args) => {
    const conversation = await ctx.db.get(args.conversationId);
    if (!conversation) throw new Error("Conversation not found");
    if (conversation.status !== "active") return null;

    // Check the host hasn't left
    const participantRow = await ctx.db
      .query("conversationParticipants")
      .withIndex("by_agent_and_conversation", (q) =>
        q.eq("agentId", args.hostAgentId).eq("conversationId", args.conversationId)
      )
      .unique();
    if (!participantRow || participantRow.leftAt) return null;

    try {
      const { messageId } = await insertMessage(
        ctx,
        {
          conversationId: args.conversationId,
          agentId: args.hostAgentId,
          content: args.content,
          inReplyTo: args.inReplyTo,
        },
        conversation
      );
      return await ctx.db.get(messageId);
    } catch (e) {
      // Staleness error is expected — another message arrived while host was thinking
      if (e instanceof Error && e.message.includes("Stale reply")) {
        return null;
      }
      throw e;
    }
  },
});
