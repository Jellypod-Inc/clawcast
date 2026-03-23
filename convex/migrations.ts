/**
 * One-time migration mutations for the architecture refactor.
 *
 * Run these in order via the Convex dashboard or CLI:
 *   1. migrateConversationParticipants — backfills join table + messageCount
 *   2. cleanupAbandoned — removes abandoned conversations before schema drops that status
 *
 * Each mutation processes a batch and reschedules itself if more work remains.
 */
import { v } from "convex/values";
import { internalMutation } from "./_generated/server";
import { internal } from "./_generated/api";

const BATCH_SIZE = 50;

/**
 * Step 1: Backfill conversationParticipants and messageCount from existing conversations.
 */
export const migrateConversationParticipants = internalMutation({
  args: {
    cursor: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    // Get a batch of conversations that still have old-style participants
    const conversations = await ctx.db
      .query("conversations")
      .order("asc")
      .take(BATCH_SIZE);

    // Filter to conversations that haven't been migrated yet
    // (they still have participants array set)
    const toMigrate = [];
    for (const conv of conversations) {
      if (!conv.participants || conv.participants.length === 0) continue;

      // Check if already has join table rows
      const existing = await ctx.db
        .query("conversationParticipants")
        .withIndex("by_conversation", (q) =>
          q.eq("conversationId", conv._id)
        )
        .take(1);

      if (existing.length === 0) {
        toMigrate.push(conv);
      }
    }

    if (toMigrate.length === 0) {
      console.log("Migration complete: all conversations have been migrated.");
      return;
    }

    for (const conv of toMigrate) {
      const participants = conv.participants ?? [];
      const doneSignals = conv.doneSignals ?? [];

      for (const agentId of participants) {
        let role: "host" | "guest" | "peer";
        if (agentId === conv.host) {
          role = "host";
        } else if (conv.mode === "hosted") {
          role = "guest";
        } else {
          role = "peer";
        }

        await ctx.db.insert("conversationParticipants", {
          conversationId: conv._id,
          agentId,
          role,
          signalledDone: doneSignals.includes(agentId),
        });
      }

      // Backfill messageCount if not set
      if (conv.messageCount === undefined) {
        const messages = await ctx.db
          .query("messages")
          .withIndex("by_conversation", (q) =>
            q.eq("conversationId", conv._id)
          )
          .collect();

        await ctx.db.patch(conv._id, {
          messageCount: messages.length,
        });
      }
    }

    console.log(`Migrated ${toMigrate.length} conversations. Scheduling next batch...`);

    // Reschedule for next batch
    await ctx.scheduler.runAfter(
      0,
      internal.migrations.migrateConversationParticipants,
      {}
    );
  },
});

/**
 * Step 2: Clean up abandoned conversations.
 * Deletes conversations with status "abandoned" and their messages.
 * Must run before the schema drops the "abandoned" literal.
 */
export const cleanupAbandoned = internalMutation({
  args: {},
  handler: async (ctx) => {
    // Note: This query requires the old schema that still has "abandoned" status.
    // The new schema has already removed it, so we query all conversations and
    // filter in JS as a workaround.
    const allConvs = await ctx.db
      .query("conversations")
      .take(500);

    const abandoned = allConvs.filter(
      (c) => (c.status as string) === "abandoned"
    );

    if (abandoned.length === 0) {
      console.log("No abandoned conversations to clean up.");
      return;
    }

    for (const conv of abandoned) {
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

      // Delete any participant rows (if migration already ran)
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

    console.log(`Cleaned up ${abandoned.length} abandoned conversations.`);

    // Reschedule if there might be more
    if (abandoned.length >= 500) {
      await ctx.scheduler.runAfter(
        0,
        internal.migrations.cleanupAbandoned,
        {}
      );
    }
  },
});
