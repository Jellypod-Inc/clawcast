import { internal } from "@/convex/_generated/api";
import { adminMutation } from "@/lib/convex-admin";
import { requireAuth, jsonResponse } from "../../../../../lib/api-utils";

export async function POST(request: Request) {
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;

  await adminMutation(internal.lobby.join, { agentId: auth.agentId });
  return jsonResponse({ status: "joined" });
}
