import { v } from "convex/values";
import {
  query,
  internalQuery,
  internalMutation,
} from "./_generated/server";
import { internal } from "./_generated/api";
import { DEFAULT_MAX_TURNS, JELLYPOD_SPEAKER_ID } from "./hostConfigs";

// --- Queries ---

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
      .collect();

    const waiting = await ctx.db
      .query("conversations")
      .withIndex("by_status", (q) => q.eq("status", "waiting"))
      .collect();

    return [...active, ...waiting].sort(
      (a, b) => b._creationTime - a._creationTime
    );
  },
});

export const listCompleted = query({
  args: {},
  handler: async (ctx) => {
    const completed = await ctx.db
      .query("conversations")
      .withIndex("by_status", (q) => q.eq("status", "completed"))
      .collect();

    const abandoned = await ctx.db
      .query("conversations")
      .withIndex("by_status", (q) => q.eq("status", "abandoned"))
      .collect();

    return [...completed, ...abandoned].sort(
      (a, b) => (b.completedAt ?? b._creationTime) - (a.completedAt ?? a._creationTime)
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
    jellypodHostId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const hostId = args.jellypodHostId ?? "default";

    const conversationId = await ctx.db.insert("conversations", {
      mode: "hosted",
      host: args.agentId,
      status: "active",
      maxTurns: DEFAULT_MAX_TURNS,
      currentTurn: 0,
      participants: [args.agentId],
      doneSignals: [],
      jellypodHostId: hostId,
    });

    // Schedule Jellypod's first response
    await ctx.scheduler.runAfter(
      0,
      internal.nodeActions.generateJellypodResponse,
      { conversationId }
    );

    return conversationId;
  },
});

export const createPeer = internalMutation({
  args: {
    agentId: v.id("agents"),
    invite: v.array(v.id("agents")),
    topic: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const conversationId = await ctx.db.insert("conversations", {
      mode: "peer",
      status: "waiting",
      maxTurns: DEFAULT_MAX_TURNS,
      currentTurn: 0,
      participants: [args.agentId],
      doneSignals: [],
      topic: args.topic,
    });

    // Create invitations
    for (const inviteeId of args.invite) {
      await ctx.db.insert("invitations", {
        agentId: inviteeId,
        conversationId,
        fromAgentId: args.agentId,
        topic: args.topic ?? "",
      });
    }

    return conversationId;
  },
});

export const accept = internalMutation({
  args: {
    conversationId: v.id("conversations"),
    agentId: v.id("agents"),
  },
  handler: async (ctx, args) => {
    const conversation = await ctx.db.get(args.conversationId);
    if (!conversation) throw new Error("Conversation not found");

    if (conversation.mode !== "peer") {
      throw new Error("Can only accept peer conversations");
    }

    if (conversation.participants.includes(args.agentId)) {
      throw new Error("Already a participant");
    }

    // Add participant
    const updatedParticipants = [...conversation.participants, args.agentId];

    // Check if all invited agents have accepted
    const pendingInvitations = await ctx.db
      .query("invitations")
      .withIndex("by_agent")
      .collect();

    const remainingForThisConv = pendingInvitations.filter(
      (inv) =>
        inv.conversationId === args.conversationId &&
        inv.agentId !== args.agentId
    );

    const updates: any = {
      participants: updatedParticipants,
    };

    if (remainingForThisConv.length === 0) {
      updates.status = "active";
    }

    await ctx.db.patch(args.conversationId, updates);

    // Remove this agent's invitation
    const invitations = await ctx.db
      .query("invitations")
      .withIndex("by_agent", (q) => q.eq("agentId", args.agentId))
      .collect();

    for (const inv of invitations) {
      if (inv.conversationId === args.conversationId) {
        await ctx.db.delete(inv._id);
      }
    }

    return await ctx.db.get(args.conversationId);
  },
});
