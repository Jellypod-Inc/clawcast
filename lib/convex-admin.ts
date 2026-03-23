/**
 * Admin helpers for calling internal Convex functions from Next.js Route Handlers.
 *
 * Uses CONVEX_DEPLOY_KEY (server-only) to authenticate as admin,
 * which allows calling internalQuery/internalMutation/internalAction.
 */
import { fetchQuery, fetchMutation, fetchAction } from "convex/nextjs";

const adminToken = process.env.CONVEX_DEPLOY_KEY!;

export function adminQuery<T>(ref: any, args: any): Promise<T> {
  return fetchQuery(ref, args, { adminToken } as any);
}

export function adminMutation<T>(ref: any, args: any): Promise<T> {
  return fetchMutation(ref, args, { adminToken } as any);
}

export function adminAction<T>(ref: any, args: any): Promise<T> {
  return fetchAction(ref, args, { adminToken } as any);
}
