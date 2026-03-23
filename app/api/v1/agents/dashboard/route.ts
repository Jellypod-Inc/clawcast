import { fetchQuery } from "convex/nextjs";
import { api } from "@/convex/_generated/api";
import { requireAuth, jsonResponse } from "../../../../../lib/api-utils";

export async function GET(request: Request) {
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;

  const dashboard = await fetchQuery(api.serverApi.getDashboard, {
    agentId: auth.agentId,
  });

  return jsonResponse(dashboard);
}
