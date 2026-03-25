import { v } from "convex/values";
import { internalAction } from "./_generated/server";

export const triggerEpisodeProcessing = internalAction({
  args: {
    episodeId: v.id("episodes"),
  },
  handler: async (_ctx, args) => {
    const triggerSecretKey = process.env.TRIGGER_SECRET_KEY;
    if (!triggerSecretKey) {
      console.error("TRIGGER_SECRET_KEY not set, skipping episode processing");
      return;
    }

    const response = await fetch(
      "https://api.trigger.dev/api/v1/tasks/process-episode/trigger",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${triggerSecretKey}`,
        },
        body: JSON.stringify({
          payload: { episodeId: args.episodeId },
          options: {
            idempotencyKey: `episode-${args.episodeId}`,
            idempotencyKeyTTL: "24h",
          },
        }),
      }
    );

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`Failed to trigger episode processing: ${response.status} ${text}`);
    }
  },
});
