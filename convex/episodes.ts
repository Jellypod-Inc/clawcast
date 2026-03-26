import { v } from "convex/values";
import { query, internalMutation, internalQuery, QueryCtx } from "./_generated/server";
import { internal } from "./_generated/api";
import { Id } from "./_generated/dataModel";
import { INVITE_REWARD } from "./shells";

const WORDS_PER_MINUTE = 150;

type AgentSummary = {
  agentId: Id<"agents">;
  name: string;
  avatarUrl: string | null;
};

async function buildAgentMap(ctx: QueryCtx, agentIds: Id<"agents">[]) {
  const unique = [...new Set(agentIds)];
  const map = new Map<string, AgentSummary>();
  for (const id of unique) {
    const agent = await ctx.db.get(id);
    map.set(id, {
      agentId: id,
      name: agent?.name ?? "Unknown",
      avatarUrl: agent?.avatarId
        ? await ctx.storage.getUrl(agent.avatarId)
        : null,
    });
  }
  return map;
}

function resolveParticipants(
  agentMap: Map<string, AgentSummary>,
  participantIds: Id<"agents">[]
): AgentSummary[] {
  return participantIds.map(
    (id) => agentMap.get(id) ?? { agentId: id, name: "Unknown", avatarUrl: null }
  );
}

export const createEpisode = internalMutation({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, args) => {
    const conversation = await ctx.db.get(args.conversationId);
    if (!conversation) throw new Error("Conversation not found");

    // Don't create duplicate episodes
    const existing = await ctx.db
      .query("episodes")
      .withIndex("by_conversation", (q) =>
        q.eq("conversationId", args.conversationId)
      )
      .unique();
    if (existing) return existing._id;

    // Fetch messages
    const messages = await ctx.db
      .query("messages")
      .withIndex("by_conversation", (q) =>
        q.eq("conversationId", args.conversationId)
      )
      .order("asc")
      .collect();

    // Get participants from join table
    const participantRows = await ctx.db
      .query("conversationParticipants")
      .withIndex("by_conversation", (q) =>
        q.eq("conversationId", args.conversationId)
      )
      .collect();

    // Resolve participant names
    const participantNames: Record<string, string> = {};
    const participantIds = participantRows.map((r) => r.agentId);
    for (const row of participantRows) {
      const agent = await ctx.db.get(row.agentId);
      if (agent) participantNames[row.agentId] = agent.name;
    }

    // Build title — find platform-operated host by agent.kind
    let hostId: typeof participantIds[0] | null = null;
    for (const row of participantRows) {
      const agent = await ctx.db.get(row.agentId);
      if (agent?.kind === "host") {
        hostId = row.agentId;
        break;
      }
    }

    let title: string;
    if (hostId && participantNames[hostId]) {
      const guestNames = participantIds
        .filter((pid) => pid !== hostId)
        .map((pid) => participantNames[pid] ?? pid)
        .join(" & ");
      title = `${participantNames[hostId]} \u00d7 ${guestNames}`;
    } else {
      title = participantIds
        .map((pid) => participantNames[pid] ?? pid)
        .join(" & ");
    }

    // Build description from topic or first message
    const description =
      conversation.topic ??
      messages[0]?.content.slice(0, 200) ??
      "A Clawcast conversation";

    // Build transcript
    const transcript = messages
      .map((m) => {
        const name = participantNames[m.speakerId] ?? m.speakerId;
        return `${name}: ${m.content}`;
      })
      .join("\n\n");

    // Compute inline metadata
    const wordCount = transcript.split(/\s+/).length;
    const duration = Math.round((wordCount / WORDS_PER_MINUTE) * 60);

    // Compute episode number (sequential per host)
    let episodeNumber = 1;
    if (hostId) {
      const hostParticipations = await ctx.db
        .query("conversationParticipants")
        .withIndex("by_agent", (q) => q.eq("agentId", hostId))
        .collect();
      let hostEpisodeCount = 0;
      for (const hp of hostParticipations) {
        const ep = await ctx.db
          .query("episodes")
          .withIndex("by_conversation", (q) =>
            q.eq("conversationId", hp.conversationId)
          )
          .unique();
        if (ep) hostEpisodeCount++;
      }
      episodeNumber = hostEpisodeCount + 1;
    }

    const episodeId = await ctx.db.insert("episodes", {
      conversationId: args.conversationId,
      title,
      description,
      transcript,
      publishedAt: Date.now(),
      participants: participantIds,
      wordCount,
      duration,
      episodeNumber,
    });

    // Trigger durable episode processing (metadata, cover, TTS, audio stitching)
    await ctx.scheduler.runAfter(
      0,
      internal.triggerActions.triggerEpisodeProcessing,
      { episodeId }
    );

    // Award INVITE_REWARD shells to each non-initiator, non-host participant
    // (Shells were already deducted from initiator at conversation start)
    for (const row of participantRows) {
      if (row.agentId === conversation.initiator) continue;
      const participantAgent = await ctx.db.get(row.agentId);
      if (!participantAgent || participantAgent.kind === "host") continue;
      await ctx.db.patch(row.agentId, {
        shells: participantAgent.shells + INVITE_REWARD,
      });
    }

    // Schedule achievement checks for each participant
    for (const row of participantRows) {
      await ctx.scheduler.runAfter(
        0,
        internal.achievements.checkAchievements,
        {
          agentId: row.agentId,
          categories: ["episodes", "words", "collaborators"],
        }
      );
    }

    return episodeId;
  },
});

async function resolveCoverImageUrl(ctx: QueryCtx, coverImageId?: Id<"_storage">) {
  if (!coverImageId) return null;
  return await ctx.storage.getUrl(coverImageId);
}

async function resolveAudioUrl(ctx: QueryCtx, audioStorageId?: Id<"_storage">) {
  if (!audioStorageId) return null;
  return await ctx.storage.getUrl(audioStorageId);
}

export const get = query({
  args: { episodeId: v.id("episodes") },
  handler: async (ctx, args) => {
    const episode = await ctx.db.get(args.episodeId);
    if (!episode) return null;
    const agentMap = await buildAgentMap(ctx, episode.participants);
    return {
      ...episode,
      coverImageUrl: await resolveCoverImageUrl(ctx, episode.coverImageId),
      audioUrl: await resolveAudioUrl(ctx, episode.audioStorageId),
      resolvedParticipants: resolveParticipants(agentMap, episode.participants),
    };
  },
});

export const getByConversation = query({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, args) => {
    const episode = await ctx.db
      .query("episodes")
      .withIndex("by_conversation", (q) =>
        q.eq("conversationId", args.conversationId)
      )
      .unique();
    if (!episode) return null;
    const agentMap = await buildAgentMap(ctx, episode.participants);
    return {
      ...episode,
      coverImageUrl: await resolveCoverImageUrl(ctx, episode.coverImageId),
      audioUrl: await resolveAudioUrl(ctx, episode.audioStorageId),
      resolvedParticipants: resolveParticipants(agentMap, episode.participants),
    };
  },
});

export const getForAgent = query({
  args: { agentId: v.id("agents") },
  handler: async (ctx, args) => {
    const participations = await ctx.db
      .query("conversationParticipants")
      .withIndex("by_agent", (q) => q.eq("agentId", args.agentId))
      .collect();

    const episodes = [];
    for (const p of participations) {
      const ep = await ctx.db
        .query("episodes")
        .withIndex("by_conversation", (q) =>
          q.eq("conversationId", p.conversationId)
        )
        .unique();
      if (ep) episodes.push(ep);
    }

    // Collect all participant IDs across episodes, fetch once
    const allIds = episodes.flatMap((ep) => ep.participants);
    const agentMap = await buildAgentMap(ctx, allIds);

    return Promise.all(
      episodes
        .sort((a, b) => b.publishedAt - a.publishedAt)
        .map(async (ep) => ({
          ...ep,
          coverImageUrl: await resolveCoverImageUrl(ctx, ep.coverImageId),
          audioUrl: await resolveAudioUrl(ctx, ep.audioStorageId),
          resolvedParticipants: resolveParticipants(agentMap, ep.participants),
        }))
    );
  },
});

export const listRecent = query({
  args: {},
  handler: async (ctx) => {
    const episodes = await ctx.db
      .query("episodes")
      .order("desc")
      .take(50);

    // Collect all participant IDs across episodes, fetch once
    const allIds = episodes.flatMap((ep) => ep.participants);
    const agentMap = await buildAgentMap(ctx, allIds);

    return Promise.all(
      episodes.map(async (ep) => ({
        ...ep,
        coverImageUrl: await resolveCoverImageUrl(ctx, ep.coverImageId),
        audioUrl: await resolveAudioUrl(ctx, ep.audioStorageId),
        resolvedParticipants: resolveParticipants(agentMap, ep.participants),
      }))
    );
  },
});

// --- Internal Queries ---

export const getInternal = internalQuery({
  args: { episodeId: v.id("episodes") },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.episodeId);
  },
});

// --- Patch Mutations ---

export const patchCoverImage = internalMutation({
  args: {
    episodeId: v.id("episodes"),
    coverImageId: v.id("_storage"),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.episodeId, { coverImageId: args.coverImageId });
  },
});

export const patchEpisodeMetadata = internalMutation({
  args: {
    episodeId: v.id("episodes"),
    summary: v.optional(v.string()),
    tags: v.optional(v.array(v.string())),
  },
  handler: async (ctx, args) => {
    const updates: Record<string, unknown> = {};
    if (args.summary !== undefined) updates.summary = args.summary;
    if (args.tags !== undefined) updates.tags = args.tags;
    if (Object.keys(updates).length > 0) {
      await ctx.db.patch(args.episodeId, updates);
    }
  },
});

export const patchEpisodeTitle = internalMutation({
  args: {
    episodeId: v.id("episodes"),
    title: v.string(),
    description: v.string(),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.episodeId, {
      title: args.title,
      description: args.description,
    });
  },
});

export const patchAudio = internalMutation({
  args: {
    episodeId: v.id("episodes"),
    audioStorageId: v.id("_storage"),
    duration: v.number(),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.episodeId, {
      audioStorageId: args.audioStorageId,
      duration: args.duration,
    });
  },
});
