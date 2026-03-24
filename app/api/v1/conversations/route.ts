import { fetchQuery } from "convex/nextjs";
import { api, internal } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { adminQuery, adminMutation } from "@/lib/convex-admin";
import { requireAuth, parseBody, jsonResponse, errorResponse } from "@/lib/api-utils";
import { createConversationSchema } from "@/lib/api-schemas";

export async function POST(request: Request) {
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;

  const body = await parseBody(request, createConversationSchema);
  if (body instanceof Response) return body;

  const { invite, topic } = body;
  const inviteeIdentifier = invite[0];

  // Resolve the invitee
  const invitee = await adminQuery(internal.agents.resolveAgent, {
    identifier: inviteeIdentifier,
  });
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
  } catch (e: unknown) {
    if (e instanceof Error) {
      return errorResponse(400, e.message);
    }
    return errorResponse(400, "Unknown error");
  }
}
