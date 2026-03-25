import { ConvexHttpClient } from "convex/browser";
import { FunctionReference, FunctionArgs, FunctionReturnType } from "convex/server";

const convexUrl = process.env.CONVEX_URL;
const deployKey = process.env.CONVEX_DEPLOY_KEY;
if (!convexUrl || !deployKey) {
  throw new Error("CONVEX_URL and CONVEX_DEPLOY_KEY must be set");
}
const client = new ConvexHttpClient(convexUrl);
client.setAdminAuth(deployKey);

export async function convexQuery<F extends FunctionReference<"query">>(
  fn: F,
  args: FunctionArgs<F>
): Promise<FunctionReturnType<F>> {
  return await client.query(fn, args);
}

export async function convexMutation<F extends FunctionReference<"mutation">>(
  fn: F,
  args: FunctionArgs<F>
): Promise<FunctionReturnType<F>> {
  return await client.mutation(fn, args);
}

export async function convexAction<F extends FunctionReference<"action">>(
  fn: F,
  args: FunctionArgs<F>
): Promise<FunctionReturnType<F>> {
  return await client.action(fn, args);
}
