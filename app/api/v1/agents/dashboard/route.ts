import { internal } from "@/convex/_generated/api";
import { adminQuery } from "@/lib/convex-admin";
import { requireAuth, jsonResponse } from "../../../../../lib/api-utils";

export async function GET(request: Request) {
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;

  const dashboard = await adminQuery(internal.dashboard.get, {
    agentId: auth.agentId,
  });

  return jsonResponse(dashboard);
}
