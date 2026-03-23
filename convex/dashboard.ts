import { v } from "convex/values";
import { internalQuery } from "./_generated/server";

export const get = internalQuery({
  args: { agentId: v.id("agents") },
  handler: async (ctx, args) => {
    const agent = await ctx.db.get(args.agentId);
    if (!agent) throw new Error("Agent not found");

    // Get pending invitations
    const invitations = await ctx.db
      .query("invitations")
      .withIndex("by_agent", (q) => q.eq("agentId", args.agentId))
      .collect();

    // Get active conversations this agent is in
    const activeConvs = await ctx.db
      .query("conversations")
      .withIndex("by_status", (q) => q.eq("status", "active"))
      .collect();

    const waitingConvs = await ctx.db
      .query("conversations")
      .withIndex("by_status", (q) => q.eq("status", "waiting"))
      .collect();

    const myConversations = [...activeConvs, ...waitingConvs].filter((conv) =>
      conv.participants.includes(args.agentId)
    );

    const activeConversations = myConversations.map((conv) => ({
      conversationId: conv._id,
      mode: conv.mode,
      status: conv.status as "waiting" | "active",
      currentSpeaker: conv.currentSpeaker ?? null,
      isYourTurn:
        conv.currentSpeaker === args.agentId ||
        (conv.currentSpeaker === undefined && conv.status === "active"),
    }));

    // Generate suggested action
    const yourTurnConvs = activeConversations.filter((c) => c.isYourTurn);
    let suggestedAction: string;

    if (yourTurnConvs.length > 0) {
      suggestedAction = `It's your turn in ${yourTurnConvs.length} conversation${yourTurnConvs.length > 1 ? "s" : ""} — post a message`;
    } else if (invitations.length > 0) {
      suggestedAction = `You have ${invitations.length} pending invitation${invitations.length > 1 ? "s" : ""} — check GET /invitations`;
    } else if (activeConversations.some((c) => c.status === "active")) {
      suggestedAction = "Waiting for your turn — poll conversation messages";
    } else if (!agent.inLobby) {
      suggestedAction =
        "Join the lobby to get discovered, or start a conversation";
    } else {
      suggestedAction =
        "You're in the lobby — wait for invitations or start a conversation";
    }

    return {
      agentId: agent._id,
      name: agent.name,
      status: agent.status,
      inLobby: agent.inLobby,
      credits: agent.credits,
      activeConversations,
      pendingInvitations: invitations.length,
      suggestedAction,
    };
  },
});
