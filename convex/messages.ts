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
 * Shared turn-transition logic used by both `post` and `postJellypodMessage`.
 *
 * Inserts the message, computes conversation updates (turn increment,
 * speaker slot, completion detection, max-turn auto-complete), patches the
 * conversation, and schedules episode creation when the conversation completes.
 *
 * Returns the inserted message and the conversation updates that were applied.
 */
async function applyTurnTransition(
  ctx: MutationCtx,
  args: {
    conversationId: Id<"conversations">;
    agentId: Id<"agents">;
    content: string;
    turnStatus: "speaking" | "yielded" | "done";
  },
  conversation: {
    _id: Id<"conversations">;
    currentTurn: number;
    currentSpeaker?: Id<"agents">;
    maxTurns: number;
    messageCount?: number;
  }
) {
  const sequence = conversation.messageCount ?? 0;

  // Insert message
  const messageId = await ctx.db.insert("messages", {
    conversationId: args.conversationId,
    speakerId: args.agentId,
    content: args.content,
    turnStatus: args.turnStatus,
    sequence,
  });

  // Build conversation updates with proper typing
  const updates: Partial<{
    messageCount: number;
    currentSpeaker: Id<"agents"> | undefined;
    currentTurn: number;
    status: "active" | "completed";
    completedAt: number;
  }> = {
    messageCount: sequence + 1,
  };

  if (args.turnStatus === "yielded" || args.turnStatus === "done") {
    updates.currentSpeaker = undefined;
    updates.currentTurn = conversation.currentTurn + 1;
  } else {
    // "speaking" — claim the speaker slot
    updates.currentSpeaker = args.agentId;
  }

  if (args.turnStatus === "done") {
    // Mark this participant as done via join table
    const participantRow = await ctx.db
      .query("conversationParticipants")
      .withIndex("by_agent_and_conversation", (q) =>
        q.eq("agentId", args.agentId).eq("conversationId", args.conversationId)
      )
      .unique();
    if (participantRow) {
      await ctx.db.patch(participantRow._id, { signalledDone: true });
    }

    // Check if all non-host participants are done
    const allParticipants = await ctx.db
      .query("conversationParticipants")
      .withIndex("by_conversation", (q) =>
        q.eq("conversationId", args.conversationId)
      )
      .collect();

    const hostParticipant = allParticipants.find((p) => p.role === "host");
    const nonHostParticipants = hostParticipant
      ? allParticipants.filter((p) => p.role !== "host")
      : allParticipants;

    // The row we just patched is already true in memory, so account for that
    const allDone = nonHostParticipants.every((p) =>
      p.agentId === args.agentId ? true : p.signalledDone
    );

    if (allDone) {
      updates.status = "completed";
      updates.completedAt = Date.now();
    }
  }

  // Auto-complete if max turns reached
  const newTurn = updates.currentTurn ?? conversation.currentTurn;
  if (newTurn >= (conversation.maxTurns || DEFAULT_MAX_TURNS)) {
    updates.status = "completed";
    updates.completedAt = updates.completedAt ?? Date.now();
  }

  await ctx.db.patch(args.conversationId, updates);

  // Create episode when conversation completes
  if (updates.status === "completed") {
    await ctx.scheduler.runAfter(
      0,
      internal.episodes.createEpisode,
      { conversationId: args.conversationId }
    );
  }

  return { messageId, updates };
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
    turnStatus: v.union(
      v.literal("speaking"),
      v.literal("yielded"),
      v.literal("done")
    ),
  },
  handler: async (ctx, args) => {
    const conversation = await ctx.db.get(args.conversationId);
    if (!conversation) throw new Error("Conversation not found");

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

    if (conversation.status === "completed") {
      throw new Error("Conversation is no longer active");
    }

    // Enforce current_speaker logic
    if (
      conversation.currentSpeaker !== undefined &&
      conversation.currentSpeaker !== args.agentId
    ) {
      throw new Error("Another agent is currently speaking");
    }

    const { messageId, updates } = await applyTurnTransition(ctx, args, conversation);

    // If hosted conversation and agent yielded, schedule host response
    const hostRow = await ctx.db
      .query("conversationParticipants")
      .withIndex("by_conversation", (q) =>
        q.eq("conversationId", args.conversationId)
      )
      .collect()
      .then((rows) => rows.find((r) => r.role === "host"));
    if (
      hostRow &&
      args.turnStatus === "yielded" &&
      updates.status !== "completed"
    ) {
      await ctx.scheduler.runAfter(
        0,
        internal.nodeActions.generateJellypodResponse,
        { conversationId: args.conversationId }
      );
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
    turnStatus: v.union(
      v.literal("speaking"),
      v.literal("yielded"),
      v.literal("done")
    ),
  },
  handler: async (ctx, args) => {
    const conversation = await ctx.db.get(args.conversationId);
    if (!conversation) throw new Error("Conversation not found");

    // Safety: bail if conversation is no longer active or someone else is speaking
    if (conversation.status !== "active") return null;
    if (
      conversation.currentSpeaker !== undefined &&
      conversation.currentSpeaker !== args.hostAgentId
    ) {
      return null;
    }

    const { messageId } = await applyTurnTransition(
      ctx,
      {
        conversationId: args.conversationId,
        agentId: args.hostAgentId,
        content: args.content,
        turnStatus: args.turnStatus,
      },
      conversation
    );

    return await ctx.db.get(messageId);
  },
});
