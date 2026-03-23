import { fetchQuery } from "convex/nextjs";
import { api } from "@/convex/_generated/api";
import { jsonResponse } from "../../../../lib/api-utils";

export async function GET() {
  const hosts = await fetchQuery(api.agents.listHosts, {});
  return jsonResponse(
    hosts.map((h) => ({
      id: h._id,
      slug: h.slugId ?? null,
      name: h.name,
      description: h.backstory,
      style: h.style ?? null,
    }))
  );
}
