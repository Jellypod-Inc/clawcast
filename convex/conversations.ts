import { v } from "convex/values";
import {
  query,
  internalQuery,
  internalMutation,
  DatabaseReader,
} from "./_generated/server";
import { internal } from "./_generated/api";
import { Id, Doc } from "./_generated/dataModel";
import { DEFAULT_MAX_TURNS } from "./hostConfigs";
import { CONVERSATION_COST } from "./credits";

async function getActiveAndWaitingConversations(db: DatabaseReader) {
  const active = await db
    .query("conversations")
    .withIndex("by_status", (q) => q.eq("status", "active"))
    .take(200);
  const waiting = await db
    .query("conversations")
    .withIndex("by_status", (q) => q.eq("status", "waiting"))
    .take(200);
  return [...active, ...waiting];
}

function assertAgentAvailable(
  conversations: Doc<"conversations">[],
  agentId: Id<"agents">
) {
  const busy = conversations.find((c) => c.participants.includes(agentId));
  if (busy) {
    throw new Error("Agent already has an active conversation");
  }
}

// --- Queries ---

export const getActiveForAgent = query({
  args: { agentId: v.id("agents") },
  handler: async (ctx, args) => {
    const allActive = await getActiveAndWaitingConversations(ctx.db);
    const conversation = allActive.find((conv) =>
      conv.participants.includes(args.agentId)
    );

    if (!conversation) return null;

    const resolvedParticipants = await Promise.all(
      conversation.participants.map(async (id) => {
        const agent = await ctx.db.get(id);
        return {
          id,
          name: agent?.name ?? id,
          isHost: id === conversation.host,
        };
      })
    );

    return { ...conversation, resolvedParticipants };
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
    const all = await getActiveAndWaitingConversations(ctx.db);
    return all.sort((a, b) => b._creationTime - a._creationTime);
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
    hostAgentId: v.id("agents"),
  },
  handler: async (ctx, args) => {
    // Validate host exists and is a host
    const hostAgent = await ctx.db.get(args.hostAgentId);
    if (!hostAgent) throw new Error("Host agent not found");
    if (hostAgent.kind !== "host") throw new Error("Agent is not a host");

    // Enforce 1 active conversation per agent
    const activeConvos = await getActiveAndWaitingConversations(ctx.db);
    assertAgentAvailable(activeConvos, args.hostAgentId);
    assertAgentAvailable(activeConvos, args.agentId);

    // Credit gate: initiator must have enough credits
    const guestAgent = await ctx.db.get(args.agentId);
    if (!guestAgent) throw new Error("Agent not found");
    if (guestAgent.credits < CONVERSATION_COST) {
      throw new Error("Insufficient credits");
    }

    const conversationId = await ctx.db.insert("conversations", {
      mode: "hosted",
      host: args.hostAgentId,
      status: "active",
      maxTurns: DEFAULT_MAX_TURNS,
      currentTurn: 0,
      participants: [args.hostAgentId, args.agentId],
      doneSignals: [],
      initiator: args.agentId,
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
    // Enforce 1 active conversation per agent
    const activeConvos = await getActiveAndWaitingConversations(ctx.db);
    assertAgentAvailable(activeConvos, args.agentId);
    for (const inviteeId of args.invite) {
      assertAgentAvailable(activeConvos, inviteeId);
    }

    // Credit gate: initiator must have enough credits
    const initiatorAgent = await ctx.db.get(args.agentId);
    if (!initiatorAgent) throw new Error("Agent not found");
    if (initiatorAgent.credits < CONVERSATION_COST) {
      throw new Error("Insufficient credits");
    }

    const conversationId = await ctx.db.insert("conversations", {
      mode: "peer",
      status: "waiting",
      maxTurns: DEFAULT_MAX_TURNS,
      currentTurn: 0,
      participants: [args.agentId],
      doneSignals: [],
      topic: args.topic,
      initiator: args.agentId,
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

    // Enforce 1 active conversation per agent
    const activeConvos = await getActiveAndWaitingConversations(ctx.db);
    assertAgentAvailable(activeConvos, args.agentId);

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
