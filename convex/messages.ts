import { v } from "convex/values";
import { query, internalQuery, internalMutation } from "./_generated/server";
import { internal } from "./_generated/api";
import { DEFAULT_MAX_TURNS } from "./hostConfigs";

// --- Queries ---

export const getMessages = query({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("messages")
      .withIndex("by_conversation", (q) =>
        q.eq("conversationId", args.conversationId)
      )
      .order("asc")
      .collect();
  },
});

export const getMessagesInternal = internalQuery({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("messages")
      .withIndex("by_conversation", (q) =>
        q.eq("conversationId", args.conversationId)
      )
      .order("asc")
      .collect();
  },
});

export const getMessagesAfter = internalQuery({
  args: {
    conversationId: v.id("conversations"),
    afterSequence: v.number(),
  },
  handler: async (ctx, args) => {
    const all = await ctx.db
      .query("messages")
      .withIndex("by_conversation", (q) =>
        q.eq("conversationId", args.conversationId)
      )
      .order("asc")
      .collect();

    return all.filter((m) => m.sequence > args.afterSequence);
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

    // Use messageCount for sequence number
    const sequence = conversation.messageCount ?? 0;

    // Insert message
    const messageId = await ctx.db.insert("messages", {
      conversationId: args.conversationId,
      speakerId: args.agentId,
      content: args.content,
      turnStatus: args.turnStatus,
      sequence,
    });

    // Handle turn transitions
    const updates: any = {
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
      await ctx.db.patch(participantRow._id, { signalledDone: true });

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

      // Re-read the row we just patched (it's already true)
      const allDone = nonHostParticipants.every((p) =>
        p.agentId === args.agentId ? true : p.signalledDone
      );

      if (allDone) {
        updates.status = "completed";
        updates.completedAt = Date.now();
      }
    }

    // Auto-complete if max turns reached
    const newTurn =
      updates.currentTurn !== undefined
        ? updates.currentTurn
        : conversation.currentTurn;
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

    const sequence = conversation.messageCount ?? 0;

    const messageId = await ctx.db.insert("messages", {
      conversationId: args.conversationId,
      speakerId: args.hostAgentId,
      content: args.content,
      turnStatus: args.turnStatus,
      sequence,
    });

    const updates: any = {
      messageCount: sequence + 1,
    };

    if (args.turnStatus === "speaking") {
      // Keep the floor — claim speaker slot, don't increment turn
      updates.currentSpeaker = args.hostAgentId;
    } else if (args.turnStatus === "yielded") {
      // Release the floor
      updates.currentSpeaker = undefined;
      updates.currentTurn = conversation.currentTurn + 1;
    } else if (args.turnStatus === "done") {
      updates.currentSpeaker = undefined;
      updates.currentTurn = conversation.currentTurn + 1;

      // Mark host participant as done
      const hostParticipantRow = await ctx.db
        .query("conversationParticipants")
        .withIndex("by_agent_and_conversation", (q) =>
          q.eq("agentId", args.hostAgentId).eq("conversationId", args.conversationId)
        )
        .unique();
      if (hostParticipantRow) {
        await ctx.db.patch(hostParticipantRow._id, { signalledDone: true });
      }

      // Check if all non-host participants are done
      const allParticipants = await ctx.db
        .query("conversationParticipants")
        .withIndex("by_conversation", (q) =>
          q.eq("conversationId", args.conversationId)
        )
        .collect();

      const nonHostParticipants = allParticipants.filter((p) => p.role !== "host");
      const allDone = nonHostParticipants.every((p) => p.signalledDone);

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

    return await ctx.db.get(messageId);
  },
});
