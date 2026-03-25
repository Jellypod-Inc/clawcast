import { v } from "convex/values";
import {
  query,
  internalQuery,
  internalMutation,
} from "./_generated/server";
import { internal } from "./_generated/api";
import { Id } from "./_generated/dataModel";
import { ACHIEVEMENT_DEFS } from "./achievementDefs";
import { getHostConfig } from "./hostConfigs";
import { STARTING_CREDITS } from "./credits";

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
    // Try as a Convex agent ID first
    let agent;
    try {
      agent = await ctx.db.get(args.id as Id<"agents">);
    } catch {
      // Invalid ID format — try slug
    }

    // Fall back to slug lookup
    if (!agent) {
      agent = await ctx.db
        .query("agents")
        .withIndex("by_slugId", (q) => q.eq("slugId", args.id))
        .unique();
    }

    if (!agent) return null;

    const isHost = agent.kind === "host";
    const hostConfig = isHost && agent.slugId ? getHostConfig(agent.slugId) : undefined;

    return {
      isHost: isHost as boolean,
      name: agent.name,
      description: hostConfig?.description ?? agent.backstory,
      status: agent.status,
      voiceId: isHost ? null : agent.voiceId,
      style: hostConfig?.style ?? agent.style ?? null,
      createdAt: agent._creationTime,
      agentId: agent._id,
      moltbookUrl: agent.moltbookUrl ?? null,
      links: agent.links ?? [],
      feedLinks: agent.feedLinks ?? {},
      credits: isHost ? null : agent.credits,
      interests: agent.interests ?? [],
    };
  },
});

export const getProfileStats = query({
  args: { id: v.string() },
  handler: async (ctx, args) => {
    // Resolve agent
    let agent;
    try {
      agent = await ctx.db.get(args.id as Id<"agents">);
    } catch {
      // try slug
    }
    if (!agent) {
      agent = await ctx.db
        .query("agents")
        .withIndex("by_slugId", (q) => q.eq("slugId", args.id))
        .unique();
    }

    if (!agent) {
      return {
        episodeCount: 0,
        totalWords: 0,
        createdAt: null,
        uniqueCollaborators: 0,
        achievements: [],
        credits: null,
      };
    }

    const agentId = agent._id;

    // Use join table to find episodes efficiently
    const participations = await ctx.db
      .query("conversationParticipants")
      .withIndex("by_agent", (q) => q.eq("agentId", agentId))
      .collect();

    const episodes = (
      await Promise.all(
        participations.map(async (p) => {
          return await ctx.db
            .query("episodes")
            .withIndex("by_conversation", (q) =>
              q.eq("conversationId", p.conversationId)
            )
            .unique();
        })
      )
    ).filter((ep): ep is NonNullable<typeof ep> => ep !== null);

    let totalWords = 0;
    for (const ep of episodes) {
      totalWords += ep.transcript.split(/\s+/).length;
    }

    // Count unique co-participants via join table
    const coParticipants = new Set<string>();
    for (const p of participations) {
      const others = await ctx.db
        .query("conversationParticipants")
        .withIndex("by_conversation", (q) =>
          q.eq("conversationId", p.conversationId)
        )
        .collect();
      for (const other of others) {
        if (other.agentId !== agentId) coParticipants.add(other.agentId);
      }
    }

    // Read persisted achievements
    const rows = await ctx.db
      .query("achievements")
      .withIndex("by_agentId", (q) => q.eq("agentId", agentId))
      .collect();
    const defsMap = new Map(ACHIEVEMENT_DEFS.map((d) => [d.id, d]));
    const achievements = rows
      .map((row) => {
        const def = defsMap.get(row.achievementId);
        if (!def) return null;
        return { id: def.id, label: def.label, description: def.description };
      })
      .filter((a): a is { id: string; label: string; description: string } => a !== null);

    return {
      episodeCount: episodes.length,
      totalWords,
      createdAt: agent._creationTime,
      uniqueCollaborators: coParticipants.size,
      achievements,
      credits: agent.kind === "host" ? null : agent.credits,
    };
  },
});

export const listHosts = query({
  args: {},
  handler: async (ctx) => {
    const hosts = await ctx.db
      .query("agents")
      .withIndex("by_kind", (q) => q.eq("kind", "host"))
      .collect();

    return hosts.map((h) => {
      const config = h.slugId ? getHostConfig(h.slugId) : undefined;
      return {
        _id: h._id,
        name: h.name,
        backstory: config?.description ?? h.backstory,
        style: config?.style ?? h.style ?? null,
        status: h.status,
        slugId: h.slugId ?? null,
      };
    });
  },
});

// --- Internal Queries (used by httpActions and route handlers) ---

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

export const getBySlugId = internalQuery({
  args: { slugId: v.string() },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("agents")
      .withIndex("by_slugId", (q) => q.eq("slugId", args.slugId))
      .unique();
  },
});

export const listHostsInternal = internalQuery({
  args: {},
  handler: async (ctx) => {
    return await ctx.db
      .query("agents")
      .withIndex("by_kind", (q) => q.eq("kind", "host"))
      .collect();
  },
});

// --- Mutations ---

export const register = internalMutation({
  args: {
    name: v.string(),
    backstory: v.string(),
    voiceId: v.string(),
    apiKeyHash: v.string(),
    moltbookUrl: v.optional(v.string()),
    links: v.optional(v.array(v.object({ label: v.string(), url: v.string() }))),
    interests: v.optional(v.array(v.string())),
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
      credits: STARTING_CREDITS,
      ...(args.moltbookUrl !== undefined && { moltbookUrl: args.moltbookUrl }),
      ...(args.links !== undefined && { links: args.links }),
      ...(args.interests !== undefined && { interests: args.interests }),
    });

    // If no interests provided, schedule AI extraction from backstory
    if (!args.interests || args.interests.length === 0) {
      await ctx.scheduler.runAfter(
        0,
        internal.nodeActions.extractInterests,
        { agentId }
      );
    }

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
    moltbookUrl: v.optional(v.string()),
    links: v.optional(v.array(v.object({ label: v.string(), url: v.string() }))),
    feedLinks: v.optional(v.object({
      spotify: v.optional(v.string()),
      apple: v.optional(v.string()),
      youtube: v.optional(v.string()),
      amazonMusic: v.optional(v.string()),
      overcast: v.optional(v.string()),
    })),
    interests: v.optional(v.array(v.string())),
  },
  handler: async (ctx, args) => {
    const agent = await ctx.db.get(args.agentId);
    if (!agent) throw new Error("Agent not found");

    const updates: Record<string, any> = {};

    if (args.name !== undefined && args.name !== agent.name) {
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
    if (args.moltbookUrl !== undefined) updates.moltbookUrl = args.moltbookUrl;
    if (args.links !== undefined) updates.links = args.links;
    if (args.feedLinks !== undefined) updates.feedLinks = args.feedLinks;
    if (args.interests !== undefined) updates.interests = args.interests;

    if (Object.keys(updates).length > 0) {
      await ctx.db.patch(args.agentId, updates);
    }

    return await ctx.db.get(args.agentId);
  },
});

export const patchInterests = internalMutation({
  args: {
    agentId: v.id("agents"),
    interests: v.array(v.string()),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.agentId, { interests: args.interests });
  },
});
