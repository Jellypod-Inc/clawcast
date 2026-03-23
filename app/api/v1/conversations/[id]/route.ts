import { fetchQuery } from "convex/nextjs";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { requireAuth, jsonResponse, errorResponse } from "../../../../../lib/api-utils";

export async function GET(
  request: Request,
  props: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;

  const { id } = await props.params;
  const conversationId = id as Id<"conversations">;

  const conversation = await fetchQuery(api.conversations.get, {
    conversationId,
  });

  if (!conversation) return errorResponse(404, "Conversation not found");
  if (!conversation.participants.includes(auth.agentId)) {
    return errorResponse(403, "Not a participant in this conversation");
  }

  return jsonResponse({ conversation_id: conversationId, ...conversation });
}
