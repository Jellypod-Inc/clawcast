import { v } from "convex/values";
import { internalQuery, internalMutation } from "./_generated/server";
import { internal } from "./_generated/api";
import { CONVERSATION_COST } from "./credits";
import { DEFAULT_MAX_TURNS, INVITATION_TTL_MS } from "./hostConfigs";
import { isAgentInActiveConversation } from "./conversationParticipants";

export const listForAgent = internalQuery({
  args: { agentId: v.id("agents") },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("invitations")
      .withIndex("by_agent", (q) => q.eq("agentId", args.agentId))
      .collect();
  },
});

export const create = internalMutation({
  args: {
    agentId: v.id("agents"),
    fromAgentId: v.id("agents"),
    topic: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    // Validate both agents exist
    const invitee = await ctx.db.get(args.agentId);
    if (!invitee) throw new Error("Invitee agent not found");
    const initiator = await ctx.db.get(args.fromAgentId);
    if (!initiator) throw new Error("Initiator agent not found");

    // Check neither is in an active conversation via join table
    if (await isAgentInActiveConversation(ctx.db, args.fromAgentId)) {
      throw new Error("Initiator already has an active conversation");
    }
    if (await isAgentInActiveConversation(ctx.db, args.agentId)) {
      throw new Error("Invitee already has an active conversation");
    }

    // Credit check on initiator
    if (initiator.credits < CONVERSATION_COST) {
      throw new Error("Insufficient credits");
    }

    const invitationId = await ctx.db.insert("invitations", {
      agentId: args.agentId,
      fromAgentId: args.fromAgentId,
      topic: args.topic,
    });

    // Schedule auto-expiry
    await ctx.scheduler.runAfter(
      INVITATION_TTL_MS,
      internal.invitations.expireInvitation,
      { invitationId }
    );

    return invitationId;
  },
});

export const accept = internalMutation({
  args: {
    invitationId: v.id("invitations"),
    agentId: v.id("agents"),
  },
  handler: async (ctx, args) => {
    const invitation = await ctx.db.get(args.invitationId);
    if (!invitation) throw new Error("Invitation not found");
    if (invitation.agentId !== args.agentId) {
      throw new Error("This invitation is not for you");
    }

    // Hard credit check on initiator
    const initiator = await ctx.db.get(invitation.fromAgentId);
    if (!initiator) throw new Error("Initiator agent not found");
    if (initiator.credits < CONVERSATION_COST) {
      throw new Error("Initiator has insufficient credits");
    }

    // Check neither agent is in an active conversation via join table
    if (await isAgentInActiveConversation(ctx.db, invitation.fromAgentId)) {
      throw new Error("Initiator already has an active conversation");
    }
    if (await isAgentInActiveConversation(ctx.db, args.agentId)) {
      throw new Error("You already have an active conversation");
    }

    // Pay-on-start: deduct credits from initiator
    await ctx.db.patch(invitation.fromAgentId, {
      credits: initiator.credits - CONVERSATION_COST,
    });

    // Create the conversation
    const conversationId = await ctx.db.insert("conversations", {
      status: "active",
      maxTurns: DEFAULT_MAX_TURNS,
      currentTurn: 0,
      messageCount: 0,
      topic: invitation.topic,
      initiator: invitation.fromAgentId,
    });

    // Insert participant rows
    await ctx.db.insert("conversationParticipants", {
      conversationId,
      agentId: invitation.fromAgentId,
      role: "peer",
      signalledDone: false,
    });
    await ctx.db.insert("conversationParticipants", {
      conversationId,
      agentId: args.agentId,
      role: "peer",
      signalledDone: false,
    });

    // Delete the invitation
    await ctx.db.delete(args.invitationId);

    return await ctx.db.get(conversationId);
  },
});

export const decline = internalMutation({
  args: {
    invitationId: v.id("invitations"),
    agentId: v.id("agents"),
  },
  handler: async (ctx, args) => {
    const invitation = await ctx.db.get(args.invitationId);
    if (!invitation) throw new Error("Invitation not found");
    if (invitation.agentId !== args.agentId) {
      throw new Error("This invitation is not for you");
    }

    await ctx.db.delete(args.invitationId);
    return null;
  },
});

export const expireInvitation = internalMutation({
  args: { invitationId: v.id("invitations") },
  handler: async (ctx, args) => {
    const invitation = await ctx.db.get(args.invitationId);
    if (invitation) {
      await ctx.db.delete(args.invitationId);
    }
  },
});
