import { fetchMutation } from "convex/nextjs";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { requireAuth, jsonResponse, errorResponse } from "../../../../../../lib/api-utils";

export async function POST(
  request: Request,
  props: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;

  const { id } = await props.params;
  const conversationId = id as Id<"conversations">;

  try {
    const conversation = await fetchMutation(
      api.serverApi.acceptConversation,
      { conversationId, agentId: auth.agentId }
    );
    return jsonResponse({
      conversation_id: conversationId,
      ...conversation,
    });
  } catch (e: any) {
    return errorResponse(400, e.message);
  }
}
