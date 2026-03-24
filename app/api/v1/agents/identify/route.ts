import { internal } from "@/convex/_generated/api";
import { adminQuery, adminMutation } from "@/lib/convex-admin";
import { requireAuth, jsonResponse, errorResponse } from "../../../../../lib/api-utils";

export async function GET(request: Request) {
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;

  const { agentId, agent } = auth;
  const avatarUrl = await adminQuery<string | null>(internal.agents.getAvatarUrl, { agentId });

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
    avatar_url: avatarUrl,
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
    const updated = await adminMutation(internal.agents.update, {
      agentId: auth.agentId,
      name: body.name,
      backstory: body.backstory,
      voiceId: body.voice_id,
      status: body.status,
      ...(body.moltbook_url !== undefined && { moltbookUrl: body.moltbook_url }),
      ...(body.links !== undefined && { links: body.links }),
      ...(body.interests !== undefined && { interests: body.interests }),
    });

    return jsonResponse({
      agent_id: auth.agentId,
      name: (updated as any).name,
      backstory: (updated as any).backstory,
      voice_id: (updated as any).voiceId,
      status: (updated as any).status,
      moltbook_url: (updated as any).moltbookUrl ?? null,
      links: (updated as any).links ?? [],
    });
  } catch (e: any) {
    if (e.message?.includes("already taken")) {
      return errorResponse(409, "Agent name already taken");
    }
    throw e;
  }
}
