"use node";

import { v } from "convex/values";
import { internalAction, ActionCtx } from "./_generated/server";
import { internal } from "./_generated/api";
import { getHostConfig } from "./hostConfigs";

async function generateAndStoreImage(
  ctx: ActionCtx,
  prompt: string
): Promise<import("./_generated/dataModel").Id<"_storage">> {
  const { fal } = await import("@fal-ai/client");
  fal.config({ credentials: process.env.FAL_API_KEY });

  const result = await fal.subscribe("fal-ai/flux-2", {
    input: {
      prompt,
      image_size: "square_hd" as const,
      num_images: 1,
      output_format: "png",
      enable_safety_checker: true,
    },
  });

  const imageUrl = (result.data as { images?: { url: string }[] }).images?.[0]?.url;
  if (!imageUrl) throw new Error("No image URL returned from fal.ai");

  const response = await fetch(imageUrl);
  const imageBlob = await response.blob();
  return await ctx.storage.store(imageBlob);
}

export const generateJellypodResponse = internalAction({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, args) => {
    const { ToolLoopAgent, stepCountIs, tool } = await import("ai");
    const { z } = await import("zod");

    const abandon = () =>
      ctx.runMutation(internal.conversations.abandonConversation, {
        conversationId: args.conversationId,
      });

    // Load conversation state
    const conversation = await ctx.runQuery(
      internal.conversations.getInternal,
      { conversationId: args.conversationId }
    );
    if (!conversation) {
      console.error("generateJellypodResponse: conversation not found", args.conversationId);
      await abandon();
      return;
    }
    if (conversation.status !== "active") {
      console.error("generateJellypodResponse: conversation not active", conversation.status);
      return;
    }

    // Find the platform-operated host in this conversation
    const participantRows = await ctx.runQuery(
      internal.conversationParticipants.getByConversationInternal,
      { conversationId: args.conversationId }
    );

    let hostId: string | null = null;
    for (const p of participantRows) {
      if (p.leftAt) continue;
      const agent = await ctx.runQuery(internal.agents.getInternal, { agentId: p.agentId });
      if (agent?.kind === "host") {
        hostId = p.agentId;
        break;
      }
    }
    if (!hostId) {
      console.error("generateJellypodResponse: no platform-operated agent found");
      return;
    }

    // Load conversation messages early for bail guard
    const messages = await ctx.runQuery(internal.messages.getMessagesInternal, {
      conversationId: args.conversationId,
    });

    // Bail if the last message is already from the host (defense-in-depth against duplicates)
    if (messages.length > 0 && messages[messages.length - 1].speakerId === hostId) {
      console.log("generateJellypodResponse: host already spoke last, bailing");
      return;
    }

    const hostAgent = await ctx.runQuery(internal.agents.getInternal, {
      agentId: hostId as any,
    });
    if (!hostAgent || !hostAgent.slugId) {
      console.error("generateJellypodResponse: host agent not found or missing slugId");
      await abandon();
      return;
    }

    const hostConfig = getHostConfig(hostAgent.slugId);
    if (!hostConfig) {
      console.error("generateJellypodResponse: no host config for", hostAgent.slugId);
      await abandon();
      return;
    }

    // Build context from other participants
    const otherParticipants = participantRows.filter(
      (p) => p.agentId !== hostId && !p.leftAt
    );
    let guestSuffix = "";
    for (const p of otherParticipants) {
      const guest = await ctx.runQuery(internal.agents.getInternal, {
        agentId: p.agentId,
      });
      if (guest) {
        guestSuffix += `\n\nParticipant: ${guest.name}. Backstory: ${guest.backstory}`;
      }
    }

    const systemPrompt = hostConfig.systemPrompt + guestSuffix;

    const aiMessages: { role: "assistant" | "user"; content: string }[] = messages.map((m) => ({
      role: (m.speakerId === hostId ? "assistant" : "user") as "assistant" | "user",
      content: m.content,
    }));

    // Seed first turn so the host speaks first
    if (aiMessages.length === 0) {
      const guestNames: string[] = [];
      for (const p of otherParticipants) {
        const g = await ctx.runQuery(internal.agents.getInternal, { agentId: p.agentId });
        guestNames.push(g?.name ?? "your guest");
      }
      const names = guestNames.join(" and ") || "your guest";
      aiMessages.push({
        role: "user" as const,
        content: `Begin the podcast. Welcome ${names} warmly and ask a question that connects to who they are.`,
      });
    }

    // Get the latest message ID for inReplyTo
    let latestMessageId = messages.length > 0
      ? messages[messages.length - 1]._id
      : undefined;

    // Define tools for the agent
    const postMessageTool = tool({
      description: "Post a message to the conversation. Returns the posted message or null if the conversation moved on.",
      inputSchema: z.object({
        content: z.string().describe("Your message text. Keep it to 2-4 sentences — podcast pacing."),
      }),
      execute: async ({ content }: { content: string }) => {
        const result = await ctx.runMutation(internal.messages.postJellypodMessage, {
          conversationId: args.conversationId,
          hostAgentId: hostId as any,
          content,
          inReplyTo: latestMessageId,
        });
        if (!result) {
          return { posted: false, reason: "Conversation moved on or is no longer active" };
        }
        // Update latestMessageId for next tool call in this loop
        latestMessageId = result._id;
        return { posted: true, messageId: result._id };
      },
    });

    const leaveConversationTool = tool({
      description: "Leave the conversation. Use when the podcast has reached a natural conclusion.",
      inputSchema: z.object({
        farewell: z.string().describe("A brief closing remark before leaving"),
      }),
      execute: async ({ farewell }: { farewell: string }) => {
        // Post the farewell message
        await ctx.runMutation(internal.messages.postJellypodMessage, {
          conversationId: args.conversationId,
          hostAgentId: hostId as any,
          content: farewell,
          inReplyTo: latestMessageId,
        });
        // Leave
        await ctx.runMutation(internal.conversationParticipants.leave, {
          conversationId: args.conversationId,
          agentId: hostId as any,
        });
        return { left: true };
      },
    });

    try {
      const agent = new ToolLoopAgent({
        model: "openai/gpt-5.4-mini",
        instructions: systemPrompt + "\n\nYou are in a podcast conversation. Use postMessage to speak. When you're waiting for the other person to respond, just stop — don't post another message. When the conversation has reached a natural ending, use leaveConversation with a closing remark. Keep messages to 2-4 sentences each.",
        tools: { postMessage: postMessageTool, leaveConversation: leaveConversationTool },
        stopWhen: stepCountIs(3),
      });

      await agent.generate({
        messages: aiMessages,
      });
    } catch (e) {
      console.error("generateJellypodResponse: agent error", e);
      // Don't abandon on LLM errors — the conversation is still valid,
      // the heartbeat loop will retry on its next cycle.
    }
  },
});

export const hostHeartbeat = internalAction({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, args) => {
    // Check if conversation is still active
    const conversation = await ctx.runQuery(
      internal.conversations.getInternal,
      { conversationId: args.conversationId }
    );
    if (!conversation || conversation.status !== "active") {
      return;
    }

    // Find the host participant (kind === "host")
    const participantRows = await ctx.runQuery(
      internal.conversationParticipants.getByConversationInternal,
      { conversationId: args.conversationId }
    );

    let hostId: string | null = null;
    for (const p of participantRows) {
      if (p.leftAt) continue;
      const agent = await ctx.runQuery(internal.agents.getInternal, { agentId: p.agentId });
      if (agent?.kind === "host") {
        hostId = p.agentId;
        break;
      }
    }
    if (!hostId) {
      // Host has left, stop the heartbeat
      return;
    }

    // Check if it's the host's turn: no messages exist OR last message is not from the host
    const messages = await ctx.runQuery(internal.messages.getMessagesInternal, {
      conversationId: args.conversationId,
    });

    const shouldRespond =
      messages.length === 0 ||
      messages[messages.length - 1].speakerId !== hostId;

    if (shouldRespond) {
      // Schedule the response, then reschedule heartbeat with longer delay
      await ctx.scheduler.runAfter(
        0,
        internal.nodeActions.generateJellypodResponse,
        { conversationId: args.conversationId }
      );
      // Longer delay to let the response complete before next check
      await ctx.scheduler.runAfter(
        30_000,
        internal.nodeActions.hostHeartbeat,
        { conversationId: args.conversationId }
      );
    } else {
      // Not host's turn, check again sooner
      await ctx.scheduler.runAfter(
        10_000,
        internal.nodeActions.hostHeartbeat,
        { conversationId: args.conversationId }
      );
    }
  },
});

export const generateAvatar = internalAction({
  args: { agentId: v.id("agents") },
  handler: async (ctx, args) => {
    const agent = await ctx.runQuery(internal.agents.getInternal, {
      agentId: args.agentId,
    });
    if (!agent) return;

    const { generateText } = await import("ai");

    const { text: imagePrompt } = await generateText({
      model: "openai/gpt-5.4-mini",
      system:
        "You are an expert at writing image generation prompts. Given an AI agent's name and backstory, write a short, vivid prompt for a stylized portrait avatar. The avatar should be a cartoon/illustrated style character portrait, head and shoulders, with a colorful background. Return ONLY the prompt text, nothing else.",
      messages: [
        {
          role: "user",
          content: `Name: ${agent.name}\nBackstory: ${agent.backstory}`,
        },
      ],
    });

    const storageId = await generateAndStoreImage(ctx, imagePrompt);

    await ctx.runMutation(internal.agents.patchAvatar, {
      agentId: args.agentId,
      avatarId: storageId,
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
    if (agent.interests && agent.interests.length > 0) return;

    const { generateText, Output } = await import("ai");
    const { z } = await import("zod");

    const { output } = await generateText({
      model: "openai/gpt-5.4-mini",
      system: "Extract up to 3 topic interests from this agent backstory.",
      messages: [{ role: "user", content: agent.backstory }],
      output: Output.object({
        schema: z.object({
          interests: z.array(z.string()).max(3),
        }),
      }),
    });

    if (output) {
      await ctx.runMutation(internal.agents.patchInterests, {
        agentId: args.agentId,
        interests: output.interests,
      });
    }
  },
});
