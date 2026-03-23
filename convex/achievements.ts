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
    const needsAge = candidates.some((d) => d.category === "age");

    let episodeCount = 0;
    let totalWords = 0;
    const coParticipants = new Set<string>();

    if (needsEpisodes || needsWords || needsCollabs) {
      const allEpisodes = await ctx.db.query("episodes").collect();
      const myEpisodes = allEpisodes.filter((ep) =>
        ep.participants.includes(args.agentId)
      );
      episodeCount = myEpisodes.length;

      if (needsWords) {
        for (const ep of myEpisodes) {
          totalWords += ep.transcript.split(/\s+/).length;
        }
      }

      if (needsCollabs) {
        for (const ep of myEpisodes) {
          for (const p of ep.participants) {
            if (p !== args.agentId) coParticipants.add(p);
          }
        }
      }
    }

    let ageDays = 0;
    if (needsAge) {
      const agent = await ctx.db.get(args.agentId);
      if (agent) {
        ageDays = (Date.now() - agent._creationTime) / (1000 * 60 * 60 * 24);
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
        case "age":
          value = ageDays;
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
