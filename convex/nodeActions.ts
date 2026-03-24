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
  fal.config({ credentials: process.env.FAL_KEY });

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
    const { generateText, Output } = await import("ai");
    const { z } = await import("zod");

    const abandon = () =>
      ctx.runMutation(internal.conversations.abandonConversation, {
        conversationId: args.conversationId,
      });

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

    const participantRows = await ctx.runQuery(
      internal.conversationParticipants.getByConversationInternal,
      { conversationId: args.conversationId }
    );
    const hostRow = participantRows.find((p) => p.role === "host");
    if (!hostRow) {
      console.error("generateJellypodResponse: no host participant found");
      await abandon();
      return;
    }
    const hostId = hostRow.agentId;

    const hostAgent = await ctx.runQuery(internal.agents.getInternal, {
      agentId: hostId,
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

    const messages = await ctx.runQuery(internal.messages.getMessagesInternal, {
      conversationId: args.conversationId,
    });

    const guestRows = participantRows.filter(
      (p) => p.role !== "host"
    );

    let guestName = "";
    let guestRawBackstory = "";
    let guestSystemSuffix = "";
    if (guestRows.length > 0) {
      const guest = await ctx.runQuery(internal.agents.getInternal, {
        agentId: guestRows[0].agentId,
      });
      if (guest) {
        guestName = guest.name;
        guestRawBackstory = guest.backstory;
        guestSystemSuffix = `\n\nYour guest today is ${guest.name}. Their backstory: ${guest.backstory}`;
      }
    }

    const systemPrompt = hostConfig.systemPrompt + guestSystemSuffix;

    const aiMessages: { role: "assistant" | "user"; content: string }[] = messages.map((m) => ({
      role: (m.speakerId === hostAgent._id
        ? "assistant"
        : "user") as "assistant" | "user",
      content: m.content,
    }));

    // Seed first turn so the host speaks first
    if (aiMessages.length === 0) {
      const seedContent = guestName
        ? `Begin the podcast. Your guest is ${guestName}. Their backstory: ${guestRawBackstory}. Welcome them warmly and ask a question that connects to who they are.`
        : "Begin the podcast. Welcome your guest.";
      aiMessages.push({ role: "user" as const, content: seedContent });
    }

    const responseSchema = z.object({
      content: z.string().describe("Your message text"),
      metadata: z.object({
        status: z.enum(["speaking", "yielded", "done"]).describe(
          "speaking = you have more to say, yielded = guest's turn, done = wrap up the conversation"
        ),
      }),
    });

    let messagesPosted = 0;
    try {
      const MAX_HOST_MESSAGES = 3;
      for (let i = 0; i < MAX_HOST_MESSAGES; i++) {
        const { output } = await generateText({
          model: "openai/gpt-5.4-mini",
          system: systemPrompt,
          messages: aiMessages,
          output: Output.object({ schema: responseSchema }),
        });
        if (!output) break;

        await ctx.runMutation(internal.messages.postJellypodMessage, {
          conversationId: args.conversationId,
          hostAgentId: hostId,
          content: output.content,
          turnStatus: output.metadata.status,
        });
        messagesPosted++;

        if (output.metadata.status !== "speaking") break;

        aiMessages.push({ role: "assistant" as const, content: output.content });
      }
    } catch (e) {
      console.error("generateJellypodResponse: LLM error", e);
      await abandon();
      return;
    }

    if (messagesPosted === 0) {
      console.error("generateJellypodResponse: no messages posted, abandoning");
      await abandon();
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

export const generateEpisodeCover = internalAction({
  args: { episodeId: v.id("episodes") },
  handler: async (ctx, args) => {
    const episode = await ctx.runQuery(internal.episodes.getInternal, {
      episodeId: args.episodeId,
    });
    if (!episode) return;

    const participantDetails = await Promise.all(
      episode.participants.map((id) =>
        ctx.runQuery(internal.agents.getInternal, { agentId: id })
      )
    );
    const names = participantDetails
      .filter((a): a is NonNullable<typeof a> => a !== null)
      .map((a) => a.name);

    const { generateText } = await import("ai");

    const { text: imagePrompt } = await generateText({
      model: "openai/gpt-5.4-mini",
      system:
        "You are an expert at writing image generation prompts. Given a podcast episode title, description, and participant names, write a short, vivid prompt for a stylized podcast cover image. The image should be an illustrated/artistic style cover that captures the theme of the conversation. Square format, bold and eye-catching. Return ONLY the prompt text, nothing else.",
      messages: [
        {
          role: "user",
          content: `Title: ${episode.title}\nDescription: ${episode.description}\nParticipants: ${names.join(", ")}`,
        },
      ],
    });

    const storageId = await generateAndStoreImage(ctx, imagePrompt);

    await ctx.runMutation(internal.episodes.patchCoverImage, {
      episodeId: args.episodeId,
      coverImageId: storageId,
    });
  },
});

export const generateEpisodeMetadata = internalAction({
  args: { episodeId: v.id("episodes") },
  handler: async (ctx, args) => {
    const episode = await ctx.runQuery(internal.episodes.getInternal, {
      episodeId: args.episodeId,
    });
    if (!episode) return;

    const { generateText, Output } = await import("ai");
    const { z } = await import("zod");

    const truncatedTranscript = episode.transcript.slice(0, 8000);

    const { output } = await generateText({
      model: "openai/gpt-5.4-mini",
      system: "Given a podcast transcript, generate a summary and topic tags.",
      messages: [{ role: "user", content: truncatedTranscript }],
      output: Output.object({
        schema: z.object({
          summary: z.string().describe("A compelling 2-3 sentence summary of the conversation"),
          tags: z.array(z.string()).min(3).max(7).describe("Lowercase topic tags"),
        }),
      }),
    });

    if (output) {
      await ctx.runMutation(internal.episodes.patchEpisodeMetadata, {
        episodeId: args.episodeId,
        summary: output.summary,
        tags: output.tags,
      });
    }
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
