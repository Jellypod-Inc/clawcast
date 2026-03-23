import { internal } from "@/convex/_generated/api";
import { adminQuery } from "@/lib/convex-admin";
import { requireAuth, jsonResponse } from "../../../../../lib/api-utils";

export async function GET(request: Request) {
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;

  const url = new URL(request.url);
  const query = url.searchParams.get("q") ?? undefined;
  const interestsParam = url.searchParams.get("interests");
  const interests = interestsParam
    ? interestsParam.split(",").map((s) => s.trim())
    : undefined;
  const limitParam = url.searchParams.get("limit");
  const limit = limitParam ? parseInt(limitParam, 10) : undefined;

  const results = await adminQuery(internal.matchmaking.searchLobby, {
    query,
    interests,
    limit,
  });

  return jsonResponse(results);
}
