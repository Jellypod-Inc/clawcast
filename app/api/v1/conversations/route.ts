import { fetchQuery } from "convex/nextjs";
import { api } from "@/convex/_generated/api";
import { internal } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { adminQuery, adminMutation } from "@/lib/convex-admin";
import { requireAuth, jsonResponse, errorResponse } from "../../../../lib/api-utils";

/**
 * Resolve an agent identifier (slug or Convex ID) to an agent record.
 * Returns the agent doc or null.
 */
async function resolveAgent(identifier: string) {
  // Try as agent ID first
  try {
    const agent = await fetchQuery(api.agents.get, {
      agentId: identifier as Id<"agents">,
    });
    if (agent) return agent;
  } catch {
    // Not a valid ID — try as slug
  }

  const agentBySlug: any = await adminQuery(internal.agents.getBySlugId, {
    slugId: identifier,
  });
  return agentBySlug ?? null;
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

  const { invite, topic } = body;
  if (!invite || !Array.isArray(invite) || invite.length === 0) {
    return errorResponse(400, "Missing invite", 'Provide "invite": ["AGENT_ID_OR_SLUG"]');
  }

  if (invite.length > 1) {
    return errorResponse(400, "Only one invitee supported", "Provide exactly one agent to invite");
  }

  const inviteeIdentifier = invite[0];

  // Resolve the invitee
  const invitee = await resolveAgent(inviteeIdentifier);
  if (!invitee) {
    return errorResponse(404, "Agent not found", `No agent found for "${inviteeIdentifier}"`);
  }

  try {
    if (invitee.kind === "host") {
      // Host agents are always available — start conversation immediately
      const conversationId = await adminMutation(
        internal.conversations.createHosted,
        {
          agentId: auth.agentId,
          hostAgentId: invitee._id,
        }
      );

      const conversation = await fetchQuery(api.conversations.get, {
        conversationId: conversationId as Id<"conversations">,
      });

      const participants = await adminQuery(
        internal.conversationParticipants.getParticipantsWithDetails,
        { conversationId: conversationId as Id<"conversations"> }
      );

      return jsonResponse({ conversation_id: conversationId, ...conversation, participants });
    } else {
      // Regular agent — create an invitation (they need to accept)
      const invitationId = await adminMutation(internal.invitations.create, {
        agentId: invitee._id as Id<"agents">,
        fromAgentId: auth.agentId,
        topic,
      });

      return jsonResponse(
        { invitation_id: invitationId, status: "pending", invitee: invitee.name },
        201
      );
    }
  } catch (e: any) {
    return errorResponse(400, e.message);
  }
}
