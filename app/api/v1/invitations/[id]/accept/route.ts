import { internal } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { adminMutation, adminQuery } from "@/lib/convex-admin";
import { requireAuth, jsonResponse, errorResponse } from "../../../../../../lib/api-utils";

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
    const conv = conversation as any;

    const participants = conv?._id
      ? await adminQuery(
          internal.conversationParticipants.getParticipantsWithDetails,
          { conversationId: conv._id as Id<"conversations"> }
        )
      : [];

    return jsonResponse({
      conversation_id: conv?._id,
      ...conv,
      participants,
    });
  } catch (e: any) {
    return errorResponse(400, e.message);
  }
}
