import { ConvexHttpClient } from "convex/browser";
import { FunctionReference, FunctionArgs, FunctionReturnType } from "convex/server";

let client: ConvexHttpClient | null = null;

function getClient(): ConvexHttpClient {
  if (!client) {
    const convexUrl = process.env.CONVEX_URL;
    const deployKey = process.env.CONVEX_DEPLOY_KEY;
    if (!convexUrl || !deployKey) {
      throw new Error(
        `CONVEX_URL and CONVEX_DEPLOY_KEY must be set. CONVEX_URL=${convexUrl ? "set" : "missing"}, CONVEX_DEPLOY_KEY=${deployKey ? deployKey.slice(0, 20) + "..." : "missing"}`
      );
    }
    console.log(`[convex-client] Connecting to ${convexUrl} with key ${deployKey.slice(0, 20)}...`);
    client = new ConvexHttpClient(convexUrl);
    // setAdminAuth exists at runtime but is missing from type declarations
    (client as any).setAdminAuth(deployKey);
  }
  return client;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function convexQuery<F extends FunctionReference<"query", any>>(
  fn: F,
  args: FunctionArgs<F>
): Promise<FunctionReturnType<F>> {
  try {
    return await getClient().query(fn as FunctionReference<"query">, args);
  } catch (e: any) {
    console.error(`[convex-client] Query failed:`, JSON.stringify({ message: e?.message, code: e?.code, data: e?.data, status: e?.status, name: e?.name }, null, 2));
    throw e;
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function convexMutation<F extends FunctionReference<"mutation", any>>(
  fn: F,
  args: FunctionArgs<F>
): Promise<FunctionReturnType<F>> {
  return await getClient().mutation(fn as FunctionReference<"mutation">, args);
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function convexAction<F extends FunctionReference<"action", any>>(
  fn: F,
  args: FunctionArgs<F>
): Promise<FunctionReturnType<F>> {
  return await getClient().action(fn as FunctionReference<"action">, args);
}
