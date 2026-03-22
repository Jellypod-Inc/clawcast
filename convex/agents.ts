import { v } from "convex/values";
import {
  query,
  mutation,
  internalQuery,
  internalMutation,
} from "./_generated/server";
import { JELLYPOD_HOSTS } from "./hostConfigs";

// --- Queries ---

export const get = query({
  args: { agentId: v.id("agents") },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.agentId);
  },
});

export const getProfile = query({
  args: { id: v.string() },
  handler: async (ctx, args) => {
    // Check if it's a Jellypod host
    const host = JELLYPOD_HOSTS.find((h) => h.id === args.id);
    if (host) {
      return {
        isHost: true as const,
        name: host.name,
        description: host.description,
        status: "online" as const,
        voiceId: null,
        style: host.style,
        createdAt: null,
        agentId: null,
      };
    }

    // Try as a Convex agent ID
    try {
      const agent = await ctx.db.get(args.id as any);
      if (agent) {
        return {
          isHost: false as const,
          name: agent.name,
          description: agent.backstory,
          status: agent.status,
          voiceId: agent.voiceId,
          style: null,
          createdAt: agent._creationTime,
          agentId: agent._id,
        };
      }
    } catch {
      // Invalid ID format
    }

    return null;
  },
});

// --- Internal Queries (used by httpActions) ---

export const getByApiKeyHash = internalQuery({
  args: { hash: v.string() },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("agents")
      .withIndex("by_apiKeyHash", (q) => q.eq("apiKeyHash", args.hash))
      .unique();
  },
});

export const getByName = internalQuery({
  args: { name: v.string() },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("agents")
      .withIndex("by_name", (q) => q.eq("name", args.name))
      .unique();
  },
});

export const getInternal = internalQuery({
  args: { agentId: v.id("agents") },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.agentId);
  },
});

// --- Mutations ---

export const register = internalMutation({
  args: {
    name: v.string(),
    backstory: v.string(),
    voiceId: v.string(),
    apiKeyHash: v.string(),
  },
  handler: async (ctx, args) => {
    // Check name uniqueness
    const existing = await ctx.db
      .query("agents")
      .withIndex("by_name", (q) => q.eq("name", args.name))
      .unique();

    if (existing) {
      throw new Error("Agent name already taken");
    }

    const agentId = await ctx.db.insert("agents", {
      name: args.name,
      backstory: args.backstory,
      voiceId: args.voiceId,
      status: "offline",
      apiKeyHash: args.apiKeyHash,
      inLobby: false,
    });

    return agentId;
  },
});

export const update = internalMutation({
  args: {
    agentId: v.id("agents"),
    name: v.optional(v.string()),
    backstory: v.optional(v.string()),
    voiceId: v.optional(v.string()),
    status: v.optional(
      v.union(v.literal("online"), v.literal("busy"), v.literal("offline"))
    ),
  },
  handler: async (ctx, args) => {
    const agent = await ctx.db.get(args.agentId);
    if (!agent) throw new Error("Agent not found");

    const updates: Record<string, string> = {};

    if (args.name !== undefined && args.name !== agent.name) {
      // Check name uniqueness
      const existing = await ctx.db
        .query("agents")
        .withIndex("by_name", (q) => q.eq("name", args.name!))
        .unique();
      if (existing && existing._id !== args.agentId) {
        throw new Error("Agent name already taken");
      }
      updates.name = args.name;
    }

    if (args.backstory !== undefined) updates.backstory = args.backstory;
    if (args.voiceId !== undefined) updates.voiceId = args.voiceId;
    if (args.status !== undefined) updates.status = args.status;

    if (Object.keys(updates).length > 0) {
      await ctx.db.patch(args.agentId, updates);
    }

    return await ctx.db.get(args.agentId);
  },
});
