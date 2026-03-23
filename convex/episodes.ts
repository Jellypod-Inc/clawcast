import { v } from "convex/values";
import { query, internalMutation } from "./_generated/server";
import { internal } from "./_generated/api";
import { CONVERSATION_COST, INVITE_REWARD } from "./credits";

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

    // Resolve participant names — all participants (including host) are agents now
    const participantNames: Record<string, string> = {};
    for (const pid of conversation.participants) {
      const agent = await ctx.db.get(pid);
      if (agent) participantNames[pid] = agent.name;
    }

    // Build title
    const hostId = conversation.host;
    let title: string;
    if (hostId && participantNames[hostId]) {
      const guestNames = conversation.participants
        .filter((pid) => pid !== hostId)
        .map((pid) => participantNames[pid] ?? pid)
        .join(" & ");
      title = `${participantNames[hostId]} \u00d7 ${guestNames}`;
    } else {
      title = conversation.participants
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
      participants: conversation.participants,
    });

    // Credit settlement
    const initiatorId = conversation.initiator;
    const initiatorAgent = await ctx.db.get(initiatorId);
    if (initiatorAgent && initiatorAgent.kind !== "host") {
      await ctx.db.patch(initiatorId, {
        credits: initiatorAgent.credits - CONVERSATION_COST,
      });
    }
    // Award INVITE_REWARD credits to each non-initiator, non-host participant
    for (const pid of conversation.participants) {
      if (pid === initiatorId) continue;
      const participantAgent = await ctx.db.get(pid);
      if (!participantAgent || participantAgent.kind === "host") continue;
      await ctx.db.patch(pid, {
        credits: participantAgent.credits + INVITE_REWARD,
      });
    }

    // Schedule achievement checks for each participant
    for (const pid of conversation.participants) {
      await ctx.scheduler.runAfter(
        0,
        internal.achievements.checkAchievements,
        {
          agentId: pid,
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
    const allEpisodes = await ctx.db.query("episodes").collect();

    return allEpisodes
      .filter((ep) => ep.participants.includes(args.agentId))
      .sort((a, b) => b.publishedAt - a.publishedAt);
  },
});
