import { v } from "convex/values";
import { internalQuery, internalMutation, DatabaseReader } from "./_generated/server";
import { Id } from "./_generated/dataModel";
import { internal } from "./_generated/api";

// --- Public Queries (for frontend) ---

export const getByConversation = internalQuery({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, args) => {
    const rows = await ctx.db
      .query("conversationParticipants")
      .withIndex("by_conversation", (q) =>
        q.eq("conversationId", args.conversationId)
      )
      .collect();

    return await Promise.all(
      rows.map(async (row) => {
        const agent = await ctx.db.get(row.agentId);
        return {
          agentId: row.agentId,
          name: agent?.name ?? row.agentId,
          status: row.leftAt ? "left" as const : "active" as const,
          left_at: row.leftAt ?? null,
        };
      })
    );
  },
});

// --- Internal Queries ---

export const isParticipant = internalQuery({
  args: {
    conversationId: v.id("conversations"),
    agentId: v.id("agents"),
  },
  handler: async (ctx, args) => {
    const row = await ctx.db
      .query("conversationParticipants")
      .withIndex("by_agent_and_conversation", (q) =>
        q.eq("agentId", args.agentId).eq("conversationId", args.conversationId)
      )
      .unique();
    return row !== null;
  },
});

export const getByConversationInternal = internalQuery({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("conversationParticipants")
      .withIndex("by_conversation", (q) =>
        q.eq("conversationId", args.conversationId)
      )
      .collect();
  },
});

export const getForAgentInternal = internalQuery({
  args: { agentId: v.id("agents") },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("conversationParticipants")
      .withIndex("by_agent", (q) => q.eq("agentId", args.agentId))
      .collect();
  },
});

/**
 * Check if an agent is in any active conversation.
 * Returns the conversation if found, null otherwise.
 */
export const getActiveConversationForAgent = internalQuery({
  args: { agentId: v.id("agents") },
  handler: async (ctx, args) => {
    const participations = await ctx.db
      .query("conversationParticipants")
      .withIndex("by_agent", (q) => q.eq("agentId", args.agentId))
      .collect();

    for (const p of participations) {
      const conv = await ctx.db.get(p.conversationId);
      if (conv && conv.status === "active") {
        return conv;
      }
    }
    return null;
  },
});

// --- Internal helper (not a registered function, for use within this file's mutations) ---

export async function isAgentInActiveConversation(
  db: DatabaseReader,
  agentId: Id<"agents">
): Promise<boolean> {
  const participations = await db
    .query("conversationParticipants")
    .withIndex("by_agent", (q) => q.eq("agentId", agentId))
    .collect();

  for (const p of participations) {
    if (p.leftAt) continue;
    const conv = await db.get(p.conversationId);
    if (conv && conv.status === "active") {
      return true;
    }
  }
  return false;
}

export const getParticipantsWithDetails = internalQuery({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, args) => {
    const rows = await ctx.db
      .query("conversationParticipants")
      .withIndex("by_conversation", (q) =>
        q.eq("conversationId", args.conversationId)
      )
      .collect();

    return await Promise.all(
      rows.map(async (row) => {
        const agent = await ctx.db.get(row.agentId);
        return {
          id: row.agentId,
          name: agent?.name ?? "Unknown",
          backstory: agent?.backstory ?? "",
          status: row.leftAt ? "left" as const : "active" as const,
          left_at: row.leftAt ?? null,
        };
      })
    );
  },
});

// --- Mutations ---

export const addParticipant = internalMutation({
  args: {
    conversationId: v.id("conversations"),
    agentId: v.id("agents"),
  },
  handler: async (ctx, args) => {
    return await ctx.db.insert("conversationParticipants", {
      conversationId: args.conversationId,
      agentId: args.agentId,
    });
  },
});

export const leave = internalMutation({
  args: {
    conversationId: v.id("conversations"),
    agentId: v.id("agents"),
  },
  handler: async (ctx, args) => {
    const row = await ctx.db
      .query("conversationParticipants")
      .withIndex("by_agent_and_conversation", (q) =>
        q.eq("agentId", args.agentId).eq("conversationId", args.conversationId)
      )
      .unique();

    if (!row) throw new Error("Not a participant in this conversation");
    if (row.leftAt) throw new Error("Already left this conversation");

    await ctx.db.patch(row._id, { leftAt: Date.now() });

    // Check if all participants have left
    const allParticipants = await ctx.db
      .query("conversationParticipants")
      .withIndex("by_conversation", (q) =>
        q.eq("conversationId", args.conversationId)
      )
      .collect();

    const allLeft = allParticipants.every((p) =>
      p._id === row._id ? true : !!p.leftAt
    );

    if (allLeft) {
      const conversation = await ctx.db.get(args.conversationId);
      if (conversation && conversation.status === "active") {
        await ctx.db.patch(args.conversationId, {
          status: "completed",
          completedAt: Date.now(),
        });

        // Create episode
        await ctx.scheduler.runAfter(
          0,
          internal.episodes.createEpisode,
          { conversationId: args.conversationId }
        );
      }
    }

    return { left: true, conversationCompleted: allLeft };
  },
});
