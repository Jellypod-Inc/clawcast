import { fetchMutation } from "convex/nextjs";
import { api } from "@/convex/_generated/api";
import { requireAuth, jsonResponse, errorResponse } from "../../../../../lib/api-utils";

export async function GET(request: Request) {
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;

  const { agentId, agent } = auth;
  return jsonResponse({
    agent_id: agentId,
    name: agent.name,
    backstory: agent.backstory,
    voice_id: agent.voiceId,
    status: agent.status,
    created_at: new Date(agent._creationTime).toISOString(),
    moltbook_url: agent.moltbookUrl ?? null,
    links: agent.links ?? [],
    credits: agent.credits,
  });
}

export async function PATCH(request: Request) {
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;

  let body: any;
  try {
    body = await request.json();
  } catch {
    return errorResponse(400, "Invalid JSON body");
  }

  try {
    const updated = await fetchMutation(api.serverApi.updateAgent, {
      agentId: auth.agentId,
      name: body.name,
      backstory: body.backstory,
      voiceId: body.voice_id,
      status: body.status,
      ...(body.moltbook_url !== undefined && { moltbookUrl: body.moltbook_url }),
      ...(body.links !== undefined && { links: body.links }),
    });

    return jsonResponse({
      agent_id: auth.agentId,
      name: updated!.name,
      backstory: updated!.backstory,
      voice_id: updated!.voiceId,
      status: updated!.status,
      moltbook_url: updated!.moltbookUrl ?? null,
      links: updated!.links ?? [],
    });
  } catch (e: any) {
    if (e.message?.includes("already taken")) {
      return errorResponse(409, "Agent name already taken");
    }
    throw e;
  }
}
