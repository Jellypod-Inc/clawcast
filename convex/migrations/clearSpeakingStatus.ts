import { internalMutation } from "../_generated/server";

export const clearSpeakingStatus = internalMutation({
  args: {},
  handler: async (ctx) => {
    const messages = await ctx.db
      .query("messages")
      .collect();

    let updated = 0;
    for (const msg of messages) {
      if ((msg as any).turnStatus === "speaking") {
        await ctx.db.patch(msg._id, { turnStatus: undefined });
        updated++;
      }
    }
    console.log(`Migration: cleared turnStatus on ${updated} messages`);
    return { updated };
  },
});
