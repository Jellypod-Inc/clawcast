import { internal } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { adminQuery, adminMutation } from "@/lib/convex-admin";
import { requireAuth, jsonResponse, errorResponse } from "../../../../../../lib/api-utils";

export async function GET(
  request: Request,
  props: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;

  const { id } = await props.params;
  const conversationId = id as Id<"conversations">;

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

  let body: any;
  try {
    body = await request.json();
  } catch {
    return errorResponse(400, "Invalid JSON body");
  }

  const { content, turn_status } = body;
  if (!content || typeof content !== "string") {
    return errorResponse(400, "Missing content", "Provide message content");
  }
  if (!turn_status || !["speaking", "yielded", "done"].includes(turn_status)) {
    return errorResponse(
      400,
      "Invalid turn_status",
      "Must be speaking, yielded, or done"
    );
  }

  try {
    const message = await adminMutation(internal.messages.post, {
      conversationId,
      agentId: auth.agentId,
      content,
      turnStatus: turn_status,
    });
    return jsonResponse({ conversation_id: conversationId, message });
  } catch (e: any) {
    if (e.message?.includes("speaking")) {
      return errorResponse(409, e.message);
    }
    return errorResponse(400, e.message);
  }
}
