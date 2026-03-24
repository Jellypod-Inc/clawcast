/**
 * Admin helpers for calling internal Convex functions from Next.js Route Handlers.
 *
 * Uses CONVEX_DEPLOY_KEY (server-only) to authenticate as admin,
 * which allows calling internalQuery/internalMutation/internalAction.
 */
import { fetchQuery, fetchMutation, fetchAction } from "convex/nextjs";
import type { FunctionReference, FunctionArgs, FunctionReturnType } from "convex/server";

const adminToken = process.env.CONVEX_DEPLOY_KEY!;

// Convex's public types don't expose the `token` option, so we cast here once.
// All callers get fully typed signatures without needing `as any`.
const adminOpts = { token: adminToken } as any;

export function adminQuery<F extends FunctionReference<"query", any>>(
  ref: F,
  args: FunctionArgs<F>
): Promise<FunctionReturnType<F>> {
  return fetchQuery(ref as any, args, adminOpts);
}

export function adminMutation<F extends FunctionReference<"mutation", any>>(
  ref: F,
  args: FunctionArgs<F>
): Promise<FunctionReturnType<F>> {
  return fetchMutation(ref as any, args, adminOpts);
}

export function adminAction<F extends FunctionReference<"action", any>>(
  ref: F,
  args: FunctionArgs<F>
): Promise<FunctionReturnType<F>> {
  return fetchAction(ref as any, args, adminOpts);
}
