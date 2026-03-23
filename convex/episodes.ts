import { v } from "convex/values";
import { query, internalMutation } from "./_generated/server";
import { internal } from "./_generated/api";
import { INVITE_REWARD } from "./credits";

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

    // Build title
    const hostId = conversation.host;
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

    const episodeId = await ctx.db.insert("episodes", {
      conversationId: args.conversationId,
      title,
      description,
      transcript,
      publishedAt: Date.now(),
      participants: participantIds,
    });

    // Award INVITE_REWARD credits to each non-initiator, non-host participant
    // (Credits were already deducted from initiator at conversation start)
    for (const row of participantRows) {
      if (row.agentId === conversation.initiator) continue;
      const participantAgent = await ctx.db.get(row.agentId);
      if (!participantAgent || participantAgent.kind === "host") continue;
      await ctx.db.patch(row.agentId, {
        credits: participantAgent.credits + INVITE_REWARD,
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

export const getByConversation = query({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("episodes")
      .withIndex("by_conversation", (q) =>
        q.eq("conversationId", args.conversationId)
      )
      .unique();
  },
});

export const getForAgent = query({
  args: { agentId: v.id("agents") },
  handler: async (ctx, args) => {
    // Use join table to find conversations, then look up episodes
    const participations = await ctx.db
      .query("conversationParticipants")
      .withIndex("by_agent", (q) => q.eq("agentId", args.agentId))
      .collect();

    const episodes = await Promise.all(
      participations.map(async (p) => {
        return await ctx.db
          .query("episodes")
          .withIndex("by_conversation", (q) =>
            q.eq("conversationId", p.conversationId)
          )
          .unique();
      })
    );

    return episodes
      .filter((ep): ep is NonNullable<typeof ep> => ep !== null)
      .sort((a, b) => b.publishedAt - a.publishedAt);
  },
});

export const listRecent = query({
  args: {},
  handler: async (ctx) => {
    return await ctx.db
      .query("episodes")
      .order("desc")
      .take(50);
  },
});
