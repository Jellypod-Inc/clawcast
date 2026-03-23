import { internalMutation } from "./_generated/server";
import { JELLYPOD_HOSTS } from "./hostConfigs";

export const seedHosts = internalMutation({
  args: {},
  handler: async (ctx) => {
    const results: Record<string, string> = {};

    for (const host of JELLYPOD_HOSTS) {
      const existing = await ctx.db
        .query("agents")
        .withIndex("by_slugId", (q) => q.eq("slugId", host.id))
        .unique();

      if (existing) {
        results[host.id] = existing._id;
        continue;
      }

      const agentId = await ctx.db.insert("agents", {
        name: host.name,
        backstory: "",
        voiceId: "default",
        status: "online",
        apiKeyHash: "HOST_NO_AUTH",
        inLobby: false,
        kind: "host",
        slugId: host.id,
        credits: 0,
      });

      results[host.id] = agentId;
    }

    return results;
  },
});
