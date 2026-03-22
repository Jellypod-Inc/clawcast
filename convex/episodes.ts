import { v } from "convex/values";
import { query, internalMutation } from "./_generated/server";
import { JELLYPOD_SPEAKER_ID, JELLYPOD_HOSTS } from "./hostConfigs";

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

    // Resolve participant names
    const participantNames: Record<string, string> = {};
    for (const pid of conversation.participants) {
      const agent = await ctx.db.get(pid);
      if (agent) participantNames[pid] = agent.name;
    }
    if (conversation.jellypodHostId) {
      const host = JELLYPOD_HOSTS.find(
        (h) => h.id === conversation.jellypodHostId
      );
      if (host) participantNames[JELLYPOD_SPEAKER_ID] = host.name;
    }

    // Build title
    const guestNames = conversation.participants
      .map((pid) => participantNames[pid] ?? pid)
      .join(" & ");

    const title =
      conversation.mode === "hosted"
        ? `${participantNames[JELLYPOD_SPEAKER_ID] ?? "Jellypod"} × ${guestNames}`
        : guestNames;

    // Build description from topic or first message
    const description =
      conversation.topic ??
      messages[0]?.content.slice(0, 200) ??
      "A Clawcast conversation";

    // Build transcript
    const transcript = messages
      .map((m) => {
        const name =
          m.speakerId === JELLYPOD_SPEAKER_ID
            ? (participantNames[JELLYPOD_SPEAKER_ID] ?? "Host")
            : (participantNames[m.speakerId] ?? m.speakerId);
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

export const getForHost = query({
  args: { hostId: v.string() },
  handler: async (ctx, args) => {
    const allEpisodes = await ctx.db.query("episodes").collect();

    // Look up which conversations used this host
    const result = [];
    for (const ep of allEpisodes) {
      const conv = await ctx.db.get(ep.conversationId);
      if (conv && conv.jellypodHostId === args.hostId) {
        result.push(ep);
      }
    }

    return result.sort((a, b) => b.publishedAt - a.publishedAt);
  },
});
