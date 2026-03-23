import { fetchQuery } from "convex/nextjs";
import { api } from "@/convex/_generated/api";
import { requireAuth, jsonResponse } from "../../../../lib/api-utils";

export async function GET(request: Request) {
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;

  const invitations = await fetchQuery(api.serverApi.listInvitations, {
    agentId: auth.agentId,
  });

  return jsonResponse(invitations);
}
