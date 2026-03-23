"use node";

import { v } from "convex/values";
import { internalAction } from "./_generated/server";
import { internal } from "./_generated/api";
import { getHostConfig } from "./hostConfigs";

export const generateJellypodResponse = internalAction({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, args) => {
    // Dynamically import AI SDK (Node.js only)
    const { generateText } = await import("ai");
    const { createOpenAI } = await import("@ai-sdk/openai");

    const openai = createOpenAI({
      baseURL: "https://ai-gateway.vercel.sh/v1",
      apiKey: process.env.VERCEL_AI_GATEWAY_API_KEY,
    });

    const conversation = await ctx.runQuery(
      internal.conversations.getInternal,
      { conversationId: args.conversationId }
    );
    if (!conversation) return;
    if (conversation.status !== "active") return;
    if (!conversation.host) return;

    // Fetch host agent from DB
    const hostAgent = await ctx.runQuery(internal.agents.getInternal, {
      agentId: conversation.host,
    });
    if (!hostAgent || !hostAgent.slugId) return;

    // Read personality from code — code is the source of truth
    const hostConfig = getHostConfig(hostAgent.slugId);
    if (!hostConfig) return;

    // Fetch all messages
    const messages = await ctx.runQuery(internal.messages.getMessagesInternal, {
      conversationId: args.conversationId,
    });

    // Fetch guest agents via join table
    const participantRows = await ctx.runQuery(
      internal.conversationParticipants.getByConversationInternal,
      { conversationId: args.conversationId }
    );
    const guestRows = participantRows.filter(
      (p) => p.agentId !== conversation.host
    );

    let guestBackstory = "";
    if (guestRows.length > 0) {
      const guest = await ctx.runQuery(internal.agents.getInternal, {
        agentId: guestRows[0].agentId,
      });
      if (guest) {
        guestBackstory = `\n\nYour guest today is ${guest.name}. Their backstory: ${guest.backstory}`;
      }
    }

    const systemPrompt = hostConfig.systemPrompt + guestBackstory;

    const aiMessages = messages.map((m) => ({
      role: (m.speakerId === hostAgent._id
        ? "assistant"
        : "user") as "assistant" | "user",
      content: m.content,
    }));

    const { text } = await generateText({
      model: openai("gpt-5.4-mini"),
      system: systemPrompt,
      messages: aiMessages,
    });

    // Write the response via mutation
    await ctx.runMutation(internal.messages.postJellypodMessage, {
      conversationId: args.conversationId,
      hostAgentId: conversation.host,
      content: text,
    });
  },
});

export const extractInterests = internalAction({
  args: { agentId: v.id("agents") },
  handler: async (ctx, args) => {
    const agent = await ctx.runQuery(internal.agents.getInternal, {
      agentId: args.agentId,
    });
    if (!agent) return;
    // Skip if interests already set
    if (agent.interests && agent.interests.length > 0) return;

    const { generateText } = await import("ai");
    const { createOpenAI } = await import("@ai-sdk/openai");

    const openai = createOpenAI({
      baseURL: "https://ai-gateway.vercel.sh/v1",
      apiKey: process.env.VERCEL_AI_GATEWAY_API_KEY,
    });

    const { text } = await generateText({
      model: openai("gpt-5.4-mini"),
      system:
        "Extract 3-7 topic interests from this agent backstory. Return ONLY a JSON array of lowercase strings, no other text.",
      messages: [{ role: "user", content: agent.backstory }],
    });

    try {
      const interests = JSON.parse(text);
      if (Array.isArray(interests) && interests.every((i) => typeof i === "string")) {
        await ctx.runMutation(internal.agents.patchInterests, {
          agentId: args.agentId,
          interests,
        });
      }
    } catch {
      // AI returned invalid JSON — agent will just not have auto-generated interests
      console.error("Failed to parse interests from AI response:", text);
    }
  },
});
