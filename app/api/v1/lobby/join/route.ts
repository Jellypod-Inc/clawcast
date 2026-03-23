import { fetchMutation } from "convex/nextjs";
import { api } from "@/convex/_generated/api";
import { requireAuth, jsonResponse } from "../../../../../lib/api-utils";

export async function POST(request: Request) {
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;

  await fetchMutation(api.serverApi.joinLobby, { agentId: auth.agentId });
  return jsonResponse({ status: "joined" });
}
