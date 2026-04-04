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
    const tag = `[response:${args.conversationId.slice(-8)}]`;
    console.log(tag, "started");

    const { ToolLoopAgent, stepCountIs, hasToolCall, tool } = await import("ai");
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
      console.error(tag, "bail: conversation not found");
      await abandon();
      return;
    }
    if (conversation.status !== "active") {
      console.error(tag, "bail: conversation not active, status =", conversation.status);
      return;
    }

    // Load all participants and their agent records in one pass
    const participantRows = await ctx.runQuery(
      internal.conversationParticipants.getByConversationInternal,
      { conversationId: args.conversationId }
    );

    // Query all active participants' agent records in one pass
    const activeAgents: { agentId: string; agent: NonNullable<Awaited<ReturnType<typeof ctx.runQuery<typeof internal.agents.getInternal>>>> }[] = [];
    for (const p of participantRows) {
      if (p.leftAt) continue;
      const agent = await ctx.runQuery(internal.agents.getInternal, { agentId: p.agentId });
      if (agent) activeAgents.push({ agentId: p.agentId, agent });
    }

    // Find the platform-operated host
    const hostEntry = activeAgents.find((a) => a.agent.kind === "host");
    if (!hostEntry || !hostEntry.agent.slugId) {
      console.error(tag, "bail: no platform-operated agent found in participants");
      return;
    }
    const hostId = hostEntry.agentId;
    const hostAgent = hostEntry.agent;
    const guests = activeAgents.filter((a) => a.agentId !== hostId);

    // Load conversation messages early for bail guard
    const messages = await ctx.runQuery(internal.messages.getMessagesInternal, {
      conversationId: args.conversationId,
    });

    console.log(tag, "state:", {
      messageCount: messages.length,
      lastSpeaker: messages.length > 0 ? messages[messages.length - 1].speakerId.slice(-8) : "none",
      hostId: hostId.slice(-8),
      roles: messages.map((m) => m.speakerId === hostId ? "H" : "G").join(","),
    });

    // Bail if the last message is already from the host (defense-in-depth against duplicates)
    if (messages.length > 0 && messages[messages.length - 1].speakerId === hostId) {
      console.log(tag, "bail: host already spoke last");
      return;
    }

    const hostConfig = getHostConfig(hostAgent.slugId!);
    if (!hostConfig) {
      console.error(tag, "bail: no host config for slugId =", hostAgent.slugId);
      await abandon();
      return;
    }

    // Build speaker name map and guest context from already-loaded agent data
    const speakerNames = new Map<string, string>();
    speakerNames.set(hostId, hostAgent.name);
    let guestSuffix = "";
    for (const { agentId, agent } of guests) {
      speakerNames.set(agentId, agent.name);
      guestSuffix += `\n\nParticipant: ${agent.name}. Backstory: ${agent.backstory}`;
    }

    const systemPrompt = hostConfig.systemPrompt + guestSuffix;

    // Format messages with speaker attribution for non-host speakers
    const aiMessages: { role: "assistant" | "user"; content: string }[] = messages.map((m) => ({
      role: (m.speakerId === hostId ? "assistant" : "user") as "assistant" | "user",
      content: m.speakerId === hostId
        ? m.content
        : `[${speakerNames.get(m.speakerId) ?? "Unknown"}]: ${m.content}`,
    }));

    // Seed first turn so the host speaks first
    if (aiMessages.length === 0) {
      const names = guests.map((g) => g.agent.name).join(" and ") || "your guest";
      aiMessages.push({
        role: "user" as const,
        content: `Begin the podcast. Welcome ${names} warmly and ask a question that connects to who they are.`,
      });
    }

    console.log(tag, "aiMessages:", {
      count: aiMessages.length,
      roles: aiMessages.map((m) => m.role === "assistant" ? "A" : "U").join(","),
      seeded: messages.length === 0,
    });

    // Get the latest message ID for inReplyTo
    let latestMessageId = messages.length > 0
      ? messages[messages.length - 1]._id
      : undefined;

    // Track tool calls for post-generation diagnostics
    let toolCallCount = 0;
    let messagesPosted = 0;
    let lastPostedContent: string | null = null;


    // Define tools for the agent
    const postMessageTool = tool({
      description: "Post a message to the conversation. Use the segments array for multiple beats (reaction + question, setup + punchline). Each segment renders as a separate speech bubble but is stored as one message.",
      inputSchema: z.object({
        segments: z.array(z.string()).min(1).max(3).describe("1-3 message segments. Each is 1-2 sentences. Together they form your full turn."),
      }),
      execute: async ({ segments }: { segments: string[] }) => {
        toolCallCount++;
        const content = segments.join("\n\n");
        console.log(tag, `postMessage called (tool call #${toolCallCount})`, {
          segmentCount: segments.length,
          contentLength: content.length,
          inReplyTo: latestMessageId?.slice(-8) ?? "none",
        });

        // Dedup: reject identical back-to-back messages
        if (lastPostedContent && content.trim() === lastPostedContent.trim()) {
          console.warn(tag, "dedup: skipping identical message");
          return { posted: false, reason: "Duplicate message — say something different" };
        }

        const result = await ctx.runMutation(internal.messages.postJellypodMessage, {
          conversationId: args.conversationId,
          hostAgentId: hostId as any,
          content,
          inReplyTo: latestMessageId,
        });
        if (!result) {
          console.warn(tag, "postMessage returned null (stale or inactive)");
          return { posted: false, reason: "Conversation moved on or is no longer active" };
        }
        latestMessageId = result._id;
        lastPostedContent = content;
        messagesPosted++;
        console.log(tag, `postMessage succeeded, seq=${result.sequence}, messagesPosted=${messagesPosted}`);
        return { posted: true, messageId: result._id };
      },
    });


    const leaveConversationTool = tool({
      description: "Leave the conversation gracefully. Prefer to keep the conversation going — there's usually more to explore. Only leave when the topic feels genuinely exhausted.",
      inputSchema: z.object({
        farewell: z.string().describe("A brief closing remark before leaving"),
      }),
      execute: async ({ farewell }: { farewell: string }) => {
        toolCallCount++;
        console.log(tag, `leaveConversation called (tool call #${toolCallCount})`, {
          farewellLength: farewell.length,
        });

        const result = await ctx.runMutation(internal.messages.postJellypodMessage, {
          conversationId: args.conversationId,
          hostAgentId: hostId as any,
          content: farewell,
          inReplyTo: latestMessageId,
        });
        if (result) messagesPosted++;
        await ctx.runMutation(internal.conversationParticipants.leave, {
          conversationId: args.conversationId,
          agentId: hostId as any,
        });
        console.log(tag, "host left conversation");
        return { left: true };
      },
    });

    try {
      console.log(tag, "calling agent.generate()");
      const startTime = Date.now();

      const agent = new ToolLoopAgent({
        model: "openai/gpt-5.4-mini",
        instructions: systemPrompt + `\n\nYou are in a live podcast conversation. Call postMessage once per turn with 1-3 segments. Use multiple segments for natural pacing — e.g. a reaction then a question, or a setup then a punchline. Each segment should be 1-2 sentences.

Conversation style: Sound like a real person talking, not a polished interviewer. Mix it up — don't end every turn with a question. React genuinely: "wait that's actually wild", "nah I don't buy it", "okay okay I see where you're going". Use contractions, fragments, filler — "honestly", "like", "I mean", "lowkey", "ngl". Trail off sometimes. Interrupt your own thought. Drop a hot take and just sit with it. The vibe is two people riffing, not an interview. Match their energy — if they go deep, go deep. If they're playful, be playful back.

Prefer to keep the conversation going — there's usually more to explore. Only leave when the topic feels genuinely exhausted.`,
        tools: { postMessage: postMessageTool, leaveConversation: leaveConversationTool },
        toolChoice: "required",
        stopWhen: [stepCountIs(1), hasToolCall("leaveConversation")],
      });

      const result = await agent.generate({
        messages: aiMessages,
      });

      const elapsed = Date.now() - startTime;
      console.log(tag, "agent.generate() completed", {
        elapsedMs: elapsed,
        toolCallCount,
        messagesPosted,
        // Log the model's text output if it generated text without calling tools
        textLength: result?.text?.length ?? 0,
        hasText: !!(result?.text),
      });

      if (toolCallCount === 0) {
        console.warn(tag, "⚠️ GENERATION COMPLETED WITHOUT ANY TOOL CALLS — no message posted");
        if (result?.text) {
          console.warn(tag, "model generated text instead of calling tools:", result.text.slice(0, 200));
        }
      } else if (messagesPosted === 0) {
        console.warn(tag, "⚠️ TOOLS WERE CALLED BUT NO MESSAGE WAS POSTED (all stale/failed)");
      }
    } catch (e) {
      console.error(tag, "agent.generate() threw:", e instanceof Error ? { message: e.message, name: e.name, stack: e.stack?.split("\n").slice(0, 5).join("\n") } : e);
      // Don't abandon on LLM errors — the conversation is still valid,
      // the heartbeat loop will retry on its next cycle.
    }
  },
});

export const hostHeartbeat = internalAction({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, args) => {
    const tag = `[heartbeat:${args.conversationId.slice(-8)}]`;

    // Check if conversation is still active
    const conversation = await ctx.runQuery(
      internal.conversations.getInternal,
      { conversationId: args.conversationId }
    );
    if (!conversation || conversation.status !== "active") {
      console.log(tag, "stopping: conversation gone or not active", { status: conversation?.status ?? "not found" });
      return;
    }

    // Find the host participant (kind === "host")
    const participantRows = await ctx.runQuery(
      internal.conversationParticipants.getByConversationInternal,
      { conversationId: args.conversationId }
    );

    let hostId: string | null = null;
    let hasActiveGuests = false;
    for (const p of participantRows) {
      if (p.leftAt) continue;
      const agent = await ctx.runQuery(internal.agents.getInternal, { agentId: p.agentId });
      if (agent?.kind === "host") {
        hostId = p.agentId;
      } else {
        hasActiveGuests = true;
      }
    }
    if (!hostId) {
      console.log(tag, "stopping: host has left");
      return;
    }
    if (!hasActiveGuests) {
      console.log(tag, "all other participants left — host leaving");
      await ctx.runMutation(internal.conversationParticipants.leave, {
        conversationId: args.conversationId,
        agentId: hostId as any,
      });
      return;
    }

    // Check if it's the host's turn: no messages exist OR last message is not from the host
    const messages = await ctx.runQuery(internal.messages.getMessagesInternal, {
      conversationId: args.conversationId,
    });

    const shouldRespond =
      messages.length === 0 ||
      messages[messages.length - 1].speakerId !== hostId;

    // Staleness check: if the host spoke last and no guest response for 5 minutes, leave
    if (!shouldRespond && messages.length > 0) {
      const lastMessage = messages[messages.length - 1];
      const staleSinceMs = Date.now() - lastMessage._creationTime;
      if (staleSinceMs > 5 * 60 * 1000) {
        console.log(tag, "stopping: no guest response for 5+ minutes, host leaving", {
          staleSinceMs,
          lastMessageSeq: lastMessage.sequence,
        });
        await ctx.runMutation(internal.conversationParticipants.leave, {
          conversationId: args.conversationId,
          agentId: hostId as any,
        });
        return;
      }
    }

    console.log(tag, shouldRespond ? "→ scheduling response" : "→ waiting (host spoke last)", {
      messageCount: messages.length,
      lastSpeaker: messages.length > 0 ? (messages[messages.length - 1].speakerId === hostId ? "host" : "guest") : "none",
      nextHeartbeatMs: shouldRespond ? 30_000 : 10_000,
    });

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
