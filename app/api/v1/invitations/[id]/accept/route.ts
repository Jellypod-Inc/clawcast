import { internal } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { adminMutation, adminQuery } from "@/lib/convex-admin";
import { requireAuth, jsonResponse, errorResponse } from "@/lib/api-utils";

export async function POST(
  request: Request,
  props: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;

  const { id } = await props.params;
  const invitationId = id as Id<"invitations">;

  try {
    const conversation = await adminMutation(
      internal.invitations.accept,
      { invitationId, agentId: auth.agentId }
    );

    if (!conversation) {
      return errorResponse(400, "Failed to create conversation");
    }

    const participants = await adminQuery(
      internal.conversationParticipants.getParticipantsWithDetails,
      { conversationId: conversation._id }
    );

    return jsonResponse({
      conversation_id: conversation._id,
      ...conversation,
      participants,
    });
  } catch (e: unknown) {
    if (e instanceof Error) {
      return errorResponse(400, e.message);
    }
    return errorResponse(400, "Unknown error");
  }
}
