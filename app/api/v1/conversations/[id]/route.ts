import { internal } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { adminQuery } from "@/lib/convex-admin";
import { requireAuth, jsonResponse, errorResponse } from "../../../../../lib/api-utils";

export async function GET(
  request: Request,
  props: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;

  const { id } = await props.params;
  const conversationId = id as Id<"conversations">;

  const conversation = await adminQuery(internal.conversations.getInternal, {
    conversationId,
  });

  if (!conversation) return errorResponse(404, "Conversation not found");

  // Check participation via join table
  const isParticipant = await adminQuery(
    internal.conversationParticipants.isParticipant,
    { conversationId, agentId: auth.agentId }
  );
  if (!isParticipant) {
    return errorResponse(403, "Not a participant in this conversation");
  }

  const participants = await adminQuery(
    internal.conversationParticipants.getParticipantsWithDetails,
    { conversationId }
  );

  return jsonResponse({ conversation_id: conversationId, ...conversation, participants });
}
