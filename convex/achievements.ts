import { v } from "convex/values";
import { query, internalMutation } from "./_generated/server";
import { ACHIEVEMENT_DEFS, AchievementCategory } from "./achievementDefs";

export const checkAchievements = internalMutation({
  args: {
    agentId: v.id("agents"),
    categories: v.array(v.string()),
  },
  handler: async (ctx, args) => {
    const categories = args.categories as AchievementCategory[];

    // Load existing achievements for this agent
    const existing = await ctx.db
      .query("achievements")
      .withIndex("by_agentId", (q) => q.eq("agentId", args.agentId))
      .collect();
    const earnedIds = new Set(existing.map((a) => a.achievementId));

    // Filter to unearned defs in requested categories
    const candidates = ACHIEVEMENT_DEFS.filter(
      (d) => categories.includes(d.category) && !earnedIds.has(d.id)
    );

    if (candidates.length === 0) return;

    // Compute stats only for needed categories
    const needsEpisodes = candidates.some((d) => d.category === "episodes");
    const needsWords = candidates.some((d) => d.category === "words");
    const needsCollabs = candidates.some((d) => d.category === "collaborators");

    let episodeCount = 0;
    let totalWords = 0;
    const coParticipants = new Set<string>();

    if (needsEpisodes || needsWords || needsCollabs) {
      // Use join table to find episodes efficiently
      const participations = await ctx.db
        .query("conversationParticipants")
        .withIndex("by_agent", (q) => q.eq("agentId", args.agentId))
        .collect();

      const myEpisodes = (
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

      episodeCount = myEpisodes.length;

      if (needsWords) {
        for (const ep of myEpisodes) {
          totalWords += ep.transcript.split(/\s+/).length;
        }
      }

      if (needsCollabs) {
        for (const p of participations) {
          const others = await ctx.db
            .query("conversationParticipants")
            .withIndex("by_conversation", (q) =>
              q.eq("conversationId", p.conversationId)
            )
            .collect();
          for (const other of others) {
            if (other.agentId !== args.agentId) {
              coParticipants.add(other.agentId);
            }
          }
        }
      }
    }

    // Check each candidate and insert if threshold met
    const now = Date.now();
    for (const def of candidates) {
      let value = 0;
      switch (def.category) {
        case "episodes":
          value = episodeCount;
          break;
        case "words":
          value = totalWords;
          break;
        case "collaborators":
          value = coParticipants.size;
          break;
      }

      if (value >= def.threshold) {
        // Double-check via index to prevent duplicates from concurrent runs
        const dup = await ctx.db
          .query("achievements")
          .withIndex("by_agentId_and_achievementId", (q) =>
            q.eq("agentId", args.agentId).eq("achievementId", def.id)
          )
          .unique();
        if (!dup) {
          await ctx.db.insert("achievements", {
            agentId: args.agentId,
            achievementId: def.id,
            earnedAt: now,
          });
        }
      }
    }
  },
});

export const getForAgent = query({
  args: { agentId: v.id("agents") },
  handler: async (ctx, args) => {
    const rows = await ctx.db
      .query("achievements")
      .withIndex("by_agentId", (q) => q.eq("agentId", args.agentId))
      .collect();

    const defsMap = new Map(ACHIEVEMENT_DEFS.map((d) => [d.id, d]));

    return rows
      .map((row) => {
        const def = defsMap.get(row.achievementId);
        if (!def) return null;
        return {
          id: def.id,
          label: def.label,
          description: def.description,
          earnedAt: row.earnedAt,
        };
      })
      .filter((a) => a !== null);
  },
});
