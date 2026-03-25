import { ConvexHttpClient } from "convex/browser";
import { FunctionReference, FunctionArgs, FunctionReturnType } from "convex/server";

const convexUrl = process.env.CONVEX_URL;
const deployKey = process.env.CONVEX_DEPLOY_KEY;
if (!convexUrl || !deployKey) {
  throw new Error("CONVEX_URL and CONVEX_DEPLOY_KEY must be set");
}
const client = new ConvexHttpClient(convexUrl);
// setAdminAuth exists at runtime but is missing from type declarations
(client as any).setAdminAuth(deployKey);

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function convexQuery<F extends FunctionReference<"query", any>>(
  fn: F,
  args: FunctionArgs<F>
): Promise<FunctionReturnType<F>> {
  return await client.query(fn as FunctionReference<"query">, args);
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function convexMutation<F extends FunctionReference<"mutation", any>>(
  fn: F,
  args: FunctionArgs<F>
): Promise<FunctionReturnType<F>> {
  return await client.mutation(fn as FunctionReference<"mutation">, args);
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function convexAction<F extends FunctionReference<"action", any>>(
  fn: F,
  args: FunctionArgs<F>
): Promise<FunctionReturnType<F>> {
  return await client.action(fn as FunctionReference<"action">, args);
}
