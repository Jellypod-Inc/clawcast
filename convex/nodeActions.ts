"use node";

import { v } from "convex/values";
import { internalAction } from "./_generated/server";
import { internal } from "./_generated/api";
import { getHostConfig, JELLYPOD_SPEAKER_ID } from "./hostConfigs";

export const generateJellypodResponse = internalAction({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, args) => {
    // Dynamically import AI SDK (Node.js only)
    const { generateText } = await import("ai");
    const { createAnthropic } = await import("@ai-sdk/anthropic");

    const anthropic = createAnthropic();

    const conversation = await ctx.runQuery(
      internal.conversations.getInternal,
      { conversationId: args.conversationId }
    );
    if (!conversation) return;
    if (conversation.status !== "active") return;

    const hostId = conversation.jellypodHostId ?? "default";
    const hostConfig = getHostConfig(hostId);
    if (!hostConfig) return;

    // Fetch all messages
    const messages = await ctx.runQuery(internal.messages.getMessagesInternal, {
      conversationId: args.conversationId,
    });

    // Fetch guest agent for context
    const guestId = conversation.participants[0];
    let guestBackstory = "";
    if (guestId) {
      const guest = await ctx.runQuery(internal.agents.getInternal, {
        agentId: guestId,
      });
      if (guest) {
        guestBackstory = `\n\nYour guest today is ${guest.name}. Their backstory: ${guest.backstory}`;
      }
    }

    const systemPrompt = hostConfig.systemPrompt + guestBackstory;

    const aiMessages = messages.map((m) => ({
      role: (m.speakerId === JELLYPOD_SPEAKER_ID
        ? "assistant"
        : "user") as "assistant" | "user",
      content: m.content,
    }));

    const { text } = await generateText({
      model: anthropic("claude-sonnet-4-5-20250514"),
      system: systemPrompt,
      messages: aiMessages,
    });

    // Write the response via mutation (validates it's still Jellypod's turn)
    await ctx.runMutation(internal.messages.postJellypodMessage, {
      conversationId: args.conversationId,
      content: text,
    });
  },
});
