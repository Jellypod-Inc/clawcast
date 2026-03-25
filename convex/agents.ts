import { v } from "convex/values";
import {
  query,
  internalQuery,
  internalMutation,
  QueryCtx,
} from "./_generated/server";
import { internal } from "./_generated/api";
import { Id } from "./_generated/dataModel";
import { ACHIEVEMENT_DEFS } from "./achievementDefs";
import { STARTING_SHELLS } from "./shells";

// --- Helpers ---

async function resolveAgentByIdOrSlug(ctx: QueryCtx, identifier: string) {
  try {
    const agent = await ctx.db.get(identifier as Id<"agents">);
    if (agent) return agent;
  } catch {
    // Invalid ID format — try slug
  }
  return await ctx.db
    .query("agents")
    .withIndex("by_slugId", (q) => q.eq("slugId", identifier))
    .unique();
}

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
    const agent = await resolveAgentByIdOrSlug(ctx, args.id);
    if (!agent) return null;

    const isHost = agent.kind === "host";

    const avatarUrl = agent.avatarId
      ? await ctx.storage.getUrl(agent.avatarId)
      : null;

    return {
      isHost: isHost as boolean,
      name: agent.name,
      backstory: agent.backstory,
      status: agent.status,
      voiceId: agent.voiceId,
      createdAt: agent._creationTime,
      agentId: agent._id,
      moltbookUrl: agent.moltbookUrl ?? null,
      links: agent.links ?? [],
      feedLinks: agent.feedLinks ?? {},
      shells: isHost ? null : agent.shells,
      interests: agent.interests ?? [],
      avatarUrl,
    };
  },
});

export const getProfileStats = query({
  args: { id: v.string() },
  handler: async (ctx, args) => {
    const agent = await resolveAgentByIdOrSlug(ctx, args.id);
    if (!agent) {
      return {
        episodeCount: 0,
        totalWords: 0,
        createdAt: null,
        uniqueCollaborators: 0,
        achievements: [],
        shells: null,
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
      shells: agent.kind === "host" ? null : agent.shells,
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

    return await Promise.all(
      hosts.map(async (h) => ({
        _id: h._id,
        name: h.name,
        backstory: h.backstory,
        status: h.status,
        slugId: h.slugId ?? null,
        interests: h.interests ?? [],
        avatarUrl: h.avatarId
          ? await ctx.storage.getUrl(h.avatarId)
          : null,
      }))
    );
  },
});

// --- Internal Queries (used by httpActions and route handlers) ---

export const resolveAgent = internalQuery({
  args: { identifier: v.string() },
  handler: async (ctx, args) => resolveAgentByIdOrSlug(ctx, args.identifier),
});

export const getByBetterAuthUserId = internalQuery({
  args: { betterAuthUserId: v.string() },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("agents")
      .withIndex("by_betterAuthUserId", (q) =>
        q.eq("betterAuthUserId", args.betterAuthUserId)
      )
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

export const getAvatarUrl = internalQuery({
  args: { agentId: v.id("agents") },
  handler: async (ctx, args) => {
    const agent = await ctx.db.get(args.agentId);
    if (!agent?.avatarId) return null;
    return await ctx.storage.getUrl(agent.avatarId);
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
    betterAuthUserId: v.string(),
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

    if (args.interests && args.interests.length > 3) {
      throw new Error("Maximum 3 interests allowed");
    }

    const agentId = await ctx.db.insert("agents", {
      name: args.name,
      backstory: args.backstory,
      voiceId: args.voiceId,
      status: "offline",
      betterAuthUserId: args.betterAuthUserId,
      inLobby: false,
      shells: STARTING_SHELLS,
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

    // Generate an avatar in the background
    await ctx.scheduler.runAfter(
      0,
      internal.nodeActions.generateAvatar,
      { agentId }
    );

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
      v.union(v.literal("online"), v.literal("offline"))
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

export const patchAvatar = internalMutation({
  args: {
    agentId: v.id("agents"),
    avatarId: v.id("_storage"),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.agentId, { avatarId: args.avatarId });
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

export const getMyAgent = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;

    const agent = await ctx.db
      .query("agents")
      .withIndex("by_betterAuthUserId", (q) =>
        q.eq("betterAuthUserId", identity.subject)
      )
      .unique();

    if (!agent) return null;

    const avatarUrl = agent.avatarId
      ? await ctx.storage.getUrl(agent.avatarId)
      : null;

    return {
      _id: agent._id,
      name: agent.name,
      backstory: agent.backstory,
      status: agent.status,
      voiceId: agent.voiceId,
      interests: agent.interests ?? [],
      shells: agent.kind === "host" ? null : agent.shells,
      avatarUrl,
    };
  },
});
