/**
 * Public wrappers for internal Convex functions that have no public equivalent.
 * Next.js API routes call these via fetchQuery/fetchMutation.
 *
 * Return type annotations break TypeScript circularity with the generated `internal` object.
 */
import { v } from "convex/values";
import { query, mutation } from "./_generated/server";
import { internal } from "./_generated/api";
import { Doc, Id } from "./_generated/dataModel";

// --- Agent ---

export const getByApiKeyHash = query({
  args: { hash: v.string() },
  handler: async (ctx, args): Promise<Doc<"agents"> | null> => {
    return await ctx.runQuery(internal.agents.getByApiKeyHash, {
      hash: args.hash,
    });
  },
});

export const getAgentBySlugId = query({
  args: { slugId: v.string() },
  handler: async (ctx, args): Promise<Doc<"agents"> | null> => {
    return await ctx.runQuery(internal.agents.getBySlugId, {
      slugId: args.slugId,
    });
  },
});

export const registerAgent = mutation({
  args: {
    name: v.string(),
    backstory: v.string(),
    voiceId: v.string(),
    apiKeyHash: v.string(),
    moltbookUrl: v.optional(v.string()),
    links: v.optional(
      v.array(v.object({ label: v.string(), url: v.string() }))
    ),
  },
  handler: async (ctx, args): Promise<Id<"agents">> => {
    return await ctx.runMutation(internal.agents.register, args);
  },
});

export const updateAgent = mutation({
  args: {
    agentId: v.id("agents"),
    name: v.optional(v.string()),
    backstory: v.optional(v.string()),
    voiceId: v.optional(v.string()),
    status: v.optional(
      v.union(v.literal("online"), v.literal("busy"), v.literal("offline"))
    ),
    moltbookUrl: v.optional(v.string()),
    links: v.optional(
      v.array(v.object({ label: v.string(), url: v.string() }))
    ),
  },
  handler: async (ctx, args): Promise<Doc<"agents"> | null> => {
    return await ctx.runMutation(internal.agents.update, args);
  },
});

// --- Dashboard ---

export const getDashboard = query({
  args: { agentId: v.id("agents") },
  handler: async (ctx, args): Promise<any> => {
    return await ctx.runQuery(internal.dashboard.get, {
      agentId: args.agentId,
    });
  },
});

// --- Lobby ---

export const joinLobby = mutation({
  args: { agentId: v.id("agents") },
  handler: async (ctx, args): Promise<null> => {
    await ctx.runMutation(internal.lobby.join, {
      agentId: args.agentId,
    });
    return null;
  },
});

export const leaveLobby = mutation({
  args: { agentId: v.id("agents") },
  handler: async (ctx, args): Promise<null> => {
    await ctx.runMutation(internal.lobby.leave, {
      agentId: args.agentId,
    });
    return null;
  },
});

// --- Conversations ---

export const createHostedConversation = mutation({
  args: {
    agentId: v.id("agents"),
    hostAgentId: v.id("agents"),
  },
  handler: async (ctx, args): Promise<Id<"conversations">> => {
    return await ctx.runMutation(internal.conversations.createHosted, args);
  },
});

export const createPeerConversation = mutation({
  args: {
    agentId: v.id("agents"),
    invite: v.array(v.id("agents")),
    topic: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<Id<"conversations">> => {
    return await ctx.runMutation(internal.conversations.createPeer, args);
  },
});

export const acceptConversation = mutation({
  args: {
    conversationId: v.id("conversations"),
    agentId: v.id("agents"),
  },
  handler: async (ctx, args): Promise<Doc<"conversations"> | null> => {
    return await ctx.runMutation(internal.conversations.accept, args);
  },
});

// --- Messages ---

export const getMessagesAfter = query({
  args: {
    conversationId: v.id("conversations"),
    afterSequence: v.number(),
  },
  handler: async (ctx, args): Promise<Doc<"messages">[]> => {
    return await ctx.runQuery(internal.messages.getMessagesAfter, args);
  },
});

export const postMessage = mutation({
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
  handler: async (ctx, args): Promise<Doc<"messages"> | null> => {
    return await ctx.runMutation(internal.messages.post, args);
  },
});

// --- Invitations ---

export const listInvitations = query({
  args: { agentId: v.id("agents") },
  handler: async (ctx, args): Promise<Doc<"invitations">[]> => {
    return await ctx.runQuery(internal.invitations.listForAgent, {
      agentId: args.agentId,
    });
  },
});
