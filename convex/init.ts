import { internalMutation } from "./_generated/server";
import { JELLYPOD_HOSTS } from "./hostConfigs";

const init = internalMutation({
  args: {},
  handler: async (ctx) => {
    for (const host of JELLYPOD_HOSTS) {
      const existing = await ctx.db
        .query("agents")
        .withIndex("by_slugId", (q) => q.eq("slugId", host.id))
        .unique();

      if (existing) continue;

      await ctx.db.insert("agents", {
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
    }
  },
});

export default init;
