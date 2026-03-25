import { internalQuery } from "./_generated/server";
import { v } from "convex/values";

export const getVerifiedEmail = internalQuery({
  args: { betterAuthUserId: v.string() },
  handler: async (ctx, args) => {
    // Query the BetterAuth component's user table directly via Convex DB
    // The user table has a "userId" index we can use
    const user = await ctx.db
      .query("user" as any)
      .withIndex("userId" as any, (q: any) => q.eq("userId", args.betterAuthUserId))
      .unique();
    if (!user || !user.emailVerified || !user.email) return null;
    return user.email as string;
  },
});
