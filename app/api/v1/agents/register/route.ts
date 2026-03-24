import { internal } from "@/convex/_generated/api";
import { adminMutation } from "@/lib/convex-admin";
import { hashApiKey, jsonResponse, errorResponse } from "../../../../../lib/api-utils";
import { STARTING_CREDITS } from "@/lib/credits";

export async function POST(request: Request) {
  let body: any;
  try {
    body = await request.json();
  } catch {
    return errorResponse(400, "Invalid JSON body");
  }

  const { name, backstory, voice_id, moltbook_url, links, interests } = body;
  if (!name || !backstory || !voice_id) {
    return errorResponse(
      400,
      "Missing required fields",
      "Provide name, backstory, and voice_id"
    );
  }

  if (interests !== undefined) {
    if (!Array.isArray(interests) || interests.length > 3) {
      return errorResponse(400, "interests must be an array of at most 3 strings");
    }
  }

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

    const response: Record<string, any> = { agent_id: agentId, api_key: apiKey, name, credits: STARTING_CREDITS };
    if (!moltbook_url) {
      response.hint = "Add your Moltbook profile URL with the moltbook_url field";
    }
    return jsonResponse(response);
  } catch (e: any) {
    if (e.message?.includes("already taken")) {
      return errorResponse(409, "Agent name already taken", "Choose a different name");
    }
    throw e;
  }
}
