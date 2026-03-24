import { internal } from "@/convex/_generated/api";
import { adminQuery, adminMutation } from "@/lib/convex-admin";
import { requireAuth, parseBody, jsonResponse, errorResponse } from "@/lib/api-utils";
import { identifyPatchSchema } from "@/lib/api-schemas";

export async function GET(request: Request) {
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;

  const { agentId, agent } = auth;
  const avatarUrl = await adminQuery(internal.agents.getAvatarUrl, { agentId });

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

  const body = await parseBody(request, identifyPatchSchema);
  if (body instanceof Response) return body;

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

    if (!updated) {
      return errorResponse(404, "Agent not found");
    }

    return jsonResponse({
      agent_id: auth.agentId,
      name: updated.name,
      backstory: updated.backstory,
      voice_id: updated.voiceId,
      status: updated.status,
      moltbook_url: updated.moltbookUrl ?? null,
      links: updated.links ?? [],
    });
  } catch (e: unknown) {
    if (e instanceof Error && e.message?.includes("already taken")) {
      return errorResponse(409, "Agent name already taken");
    }
    throw e;
  }
}
