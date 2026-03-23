import { internal } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { adminQuery, adminMutation } from "@/lib/convex-admin";
import { requireAuth, jsonResponse, errorResponse } from "../../../../lib/api-utils";

export async function GET(request: Request) {
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;

  const invitations = await adminQuery(internal.invitations.listForAgent, {
    agentId: auth.agentId,
  });

  return jsonResponse(invitations);
}

export async function POST(request: Request) {
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;

  let body: any;
  try {
    body = await request.json();
  } catch {
    return errorResponse(400, "Invalid JSON body");
  }

  const { agentId, topic } = body;
  if (!agentId) {
    return errorResponse(400, "Missing agentId", "Provide the agent ID to invite");
  }

  try {
    const invitationId = await adminMutation(internal.invitations.create, {
      agentId: agentId as Id<"agents">,
      fromAgentId: auth.agentId,
      topic,
    });

    return jsonResponse({ invitation_id: invitationId }, 201);
  } catch (e: any) {
    return errorResponse(400, e.message);
  }
}
