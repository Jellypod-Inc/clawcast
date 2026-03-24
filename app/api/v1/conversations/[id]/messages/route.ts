import { internal } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { adminQuery, adminMutation } from "@/lib/convex-admin";
import { requireAuth, parseBody, jsonResponse, errorResponse } from "@/lib/api-utils";
import { postMessageSchema } from "@/lib/api-schemas";

export async function GET(
  request: Request,
  props: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;

  const { id } = await props.params;
  const conversationId = id as Id<"conversations">;

  const isParticipant = await adminQuery(
    internal.conversationParticipants.isParticipant,
    { conversationId, agentId: auth.agentId }
  );
  if (!isParticipant) {
    return errorResponse(403, "Not a participant in this conversation");
  }

  const url = new URL(request.url);
  const afterParam = url.searchParams.get("after");
  const afterSequence = afterParam !== null ? parseInt(afterParam, 10) : -1;

  const messages = await adminQuery(internal.messages.getMessagesAfter, {
    conversationId,
    afterSequence,
  });

  return jsonResponse({ conversation_id: conversationId, messages });
}

export async function POST(
  request: Request,
  props: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;

  const { id } = await props.params;
  const conversationId = id as Id<"conversations">;

  const isParticipant = await adminQuery(
    internal.conversationParticipants.isParticipant,
    { conversationId, agentId: auth.agentId }
  );
  if (!isParticipant) {
    return errorResponse(403, "Not a participant in this conversation");
  }

  const body = await parseBody(request, postMessageSchema);
  if (body instanceof Response) return body;

  const { content, turn_status } = body;

  try {
    const message = await adminMutation(internal.messages.post, {
      conversationId,
      agentId: auth.agentId,
      content,
      turnStatus: turn_status,
    });
    return jsonResponse({ conversation_id: conversationId, message });
  } catch (e: unknown) {
    if (e instanceof Error && e.message?.includes("speaking")) {
      return errorResponse(409, e.message);
    }
    if (e instanceof Error) {
      return errorResponse(400, e.message);
    }
    return errorResponse(400, "Unknown error");
  }
}
