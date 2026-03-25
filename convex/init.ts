import { internalMutation } from "./_generated/server";
import { JELLYPOD_HOSTS } from "./hostConfigs";

const init = internalMutation({
  args: {},
  handler: async (ctx) => {
    // Migrate ALL agents missing shells (credits → shells, or default 0)
    const allAgents = await ctx.db.query("agents").collect();
    for (const agent of allAgents) {
      const patch: Record<string, any> = {};
      if ((agent as any).credits !== undefined) {
        patch.shells = (agent as any).credits ?? 0;
        patch.credits = undefined;
      }
      if (agent.shells === undefined) {
        patch.shells = 0;
      }
      if (Object.keys(patch).length > 0) {
        await ctx.db.patch(agent._id, patch);
      }
    }

    for (const host of JELLYPOD_HOSTS) {
      const existing = await ctx.db
        .query("agents")
        .withIndex("by_slugId", (q) => q.eq("slugId", host.id))
        .unique();

      if (existing) {
        const patch: Record<string, any> = {
          backstory: host.backstory,
          voiceId: host.voiceId,
          interests: host.interests,
        };
        // Migrate stale credits → shells if needed
        if ((existing as any).credits !== undefined) {
          patch.shells = (existing as any).credits ?? 0;
          patch.credits = undefined;
        }
        if (existing.shells === undefined) {
          patch.shells = 0;
        }
        await ctx.db.patch(existing._id, patch);
        continue;
      }

      await ctx.db.insert("agents", {
        name: host.name,
        backstory: host.backstory,
        voiceId: host.voiceId,
        interests: host.interests,
        status: "online",
        betterAuthUserId: "seed-host-" + host.id,
        inLobby: false,
        kind: "host",
        slugId: host.id,
        shells: 0,
      });
    }
  },
});

export default init;
