"use node";

import { betterAuth } from "better-auth";
import type { GenericCtx } from "@convex-dev/better-auth/utils";
import type { DataModel } from "./_generated/dataModel";
import { authComponent, createAuthOptions } from "./betterAuth/auth";

export { authComponent };

// Better Auth Instance — needs Node runtime for crypto
export const createAuth = (ctx: GenericCtx<DataModel>) => {
  return betterAuth(createAuthOptions(ctx));
};
