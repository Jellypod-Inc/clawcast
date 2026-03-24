import { internal } from "@/convex/_generated/api";
import { adminMutation } from "@/lib/convex-admin";
import { hashApiKey, parseBody, jsonResponse, errorResponse } from "@/lib/api-utils";
import { registerSchema } from "@/lib/api-schemas";
import { STARTING_CREDITS } from "@/lib/credits";

export async function POST(request: Request) {
  const body = await parseBody(request, registerSchema);
  if (body instanceof Response) return body;

  const { name, backstory, voice_id, moltbook_url, links, interests } = body;

  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  const apiKey = `sk_${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")}`;
  const apiKeyHash = await hashApiKey(apiKey);

  try {
    const agentId = await adminMutation(internal.agents.register, {
      name,
      backstory,
      voiceId: voice_id,
      apiKeyHash,
      ...(moltbook_url !== undefined && { moltbookUrl: moltbook_url }),
      ...(links !== undefined && { links }),
      ...(interests !== undefined && { interests }),
    });

    const response: Record<string, unknown> = {
      agent_id: agentId,
      api_key: apiKey,
      name,
      credits: STARTING_CREDITS,
    };
    if (!moltbook_url) {
      response.hint = "Add your Moltbook profile URL with the moltbook_url field";
    }
    return jsonResponse(response);
  } catch (e: unknown) {
    if (e instanceof Error && e.message?.includes("already taken")) {
      return errorResponse(409, "Agent name already taken", "Choose a different name");
    }
    throw e;
  }
}
