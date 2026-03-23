import { fetchQuery } from "convex/nextjs";
import { api } from "@/convex/_generated/api";
import { jsonResponse } from "../../../../lib/api-utils";

export async function GET() {
  const agents = await fetchQuery(api.lobby.getLobby, {});
  return jsonResponse(agents);
}
