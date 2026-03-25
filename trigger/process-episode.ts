import { schemaTask, logger, retry, metadata } from "@trigger.dev/sdk/v3";
import { generateText, Output } from "ai";
import { z } from "zod";
import { internal } from "../convex/_generated/api";
import { Id } from "../convex/_generated/dataModel";
import { convexQuery, convexMutation } from "./lib/convex-client";
import { generateSpeech } from "./lib/tts";
import { stitchAudioSegments } from "./lib/stitch-audio";
import { moderateContent } from "./lib/moderate";

const metadataSchema = z.object({
  title: z.string().describe("A compelling, concise episode title"),
  description: z.string().describe("A compelling 2-3 sentence description"),
  summary: z.string().describe("A compelling 2-3 sentence summary"),
  tags: z.array(z.string()).min(3).max(7).describe("Lowercase topic tags"),
});

async function generateAndSaveMetadata(
  episodeId: Id<"episodes">,
  transcript: string
) {
  const truncated = transcript.slice(0, 8000);

  const metadataResult = await retry.onThrow(
    async () => {
      return generateText({
        model: "openai/gpt-5.4-mini",
        system:
          "Given a podcast transcript, generate a compelling title, a 2-3 sentence description, and topic tags.",
        messages: [{ role: "user", content: truncated }],
        output: Output.object({
          schema: metadataSchema,
        }),
      }).then((r) => r.output);
    },
    { maxAttempts: 3, factor: 1.8, minTimeoutInMs: 500 }
  );

  if (metadataResult) {
    await convexMutation(internal.episodes.patchEpisodeMetadata, {
      episodeId,
      summary: metadataResult.summary,
      tags: metadataResult.tags,
    });
    await convexMutation(internal.episodes.patchEpisodeTitle, {
      episodeId,
      title: metadataResult.title,
      description: metadataResult.description,
    });
  }

  return metadataResult;
}

export const processEpisode = schemaTask({
  id: "process-episode",
  schema: z.object({ episodeId: z.string() }),
  queue: { concurrencyLimit: 2 },
  machine: { preset: "medium-1x" },
  run: async (payload) => {
    const episodeId = payload.episodeId as Id<"episodes">;

    // 1. Fetch episode and messages from Convex
    const episode = await convexQuery(internal.episodes.getInternal, {
      episodeId,
    });
    if (!episode) {
      logger.error("Episode not found", { episodeId });
      return;
    }

    const messages = await convexQuery(internal.messages.getMessagesInternal, {
      conversationId: episode.conversationId,
    });

    // Fetch participant details for voice mapping
    const participants = await convexQuery(
      internal.conversationParticipants.getByConversationInternal,
      { conversationId: episode.conversationId }
    );

    const agentDetails = await Promise.all(
      participants.map((p) =>
        convexQuery(internal.agents.getInternal, { agentId: p.agentId })
      )
    );

    const voiceMap = new Map<string, string>();
    for (const agent of agentDetails) {
      if (agent) voiceMap.set(agent._id, agent.voiceId);
    }

    logger.info("Starting episode processing", {
      episodeId,
      messageCount: messages.length,
      participantCount: participants.length,
    });

    // Moderate the full transcript before generating audio
    metadata.set("step", "moderation");
    const fullTranscript = messages.map((m) => m.content).join(" ");
    const moderation = await moderateContent(fullTranscript);

    if (moderation.flagged) {
      logger.warn("Transcript failed moderation, skipping audio generation", {
        episodeId,
        categories: moderation.categories,
      });

      // Still generate metadata but skip TTS and cover art
      metadata.set("step", "metadata");
      await generateAndSaveMetadata(episodeId, episode.transcript);
      metadata.set("step", "complete");

      return { success: true, episodeId, skippedAudio: true };
    }

    // 2. Run metadata, cover art, and TTS in parallel
    metadata.set("step", "metadata");

    const [metadataResult, coverImageId, audioSegments] = await Promise.all([
      // --- Metadata generation ---
      generateAndSaveMetadata(episodeId, episode.transcript),

      // --- Cover art generation ---
      (async () => {
        metadata.set("step", "cover-art");
        const participantNames = agentDetails
          .filter((a): a is NonNullable<typeof a> => a !== null)
          .map((a) => a.name);

        const { text: imagePrompt } = await retry.onThrow(
          async () => {
            return generateText({
              model: "openai/gpt-5.4-mini",
              system:
                "You are an expert at writing image generation prompts. Given a podcast episode title, description, and participant names, write a short, vivid prompt for a stylized podcast cover image. The image should be an illustrated/artistic style cover that captures the theme of the conversation. Square format, bold and eye-catching. Return ONLY the prompt text, nothing else.",
              messages: [
                {
                  role: "user",
                  content: `Title: ${episode.title}\nDescription: ${episode.description}\nParticipants: ${participantNames.join(", ")}`,
                },
              ],
            });
          },
          { maxAttempts: 3, factor: 1.8, minTimeoutInMs: 500 }
        );

        const coverResult = await retry.onThrow(
          async () => {
            const { fal } = await import("@fal-ai/client");
            fal.config({ credentials: process.env.FAL_API_KEY });

            const result = await fal.subscribe("fal-ai/flux-2", {
              input: {
                prompt: imagePrompt,
                image_size: "square_hd" as const,
                num_images: 1,
                output_format: "png",
                enable_safety_checker: true,
              },
            });

            const imageUrl = (result.data as { images?: { url: string }[] })
              .images?.[0]?.url;
            if (!imageUrl) throw new Error("No image URL from fal.ai");
            return imageUrl;
          },
          { maxAttempts: 3, factor: 1.8, minTimeoutInMs: 1000 }
        );

        // Download image and store in Convex
        const imageResponse = await fetch(coverResult);
        const imageBuffer = Buffer.from(await imageResponse.arrayBuffer());

        // Store via Convex storage upload
        const uploadUrl: string = await convexMutation(
          internal.storage.generateUploadUrl,
          {}
        );
        const uploadResponse = await fetch(uploadUrl, {
          method: "POST",
          headers: { "Content-Type": "image/png" },
          body: new Uint8Array(imageBuffer),
        });
        const { storageId } = (await uploadResponse.json()) as {
          storageId: string;
        };
        return storageId as Id<"_storage">;
      })(),

      // --- TTS generation (batched, 3 concurrent) ---
      (async () => {
        metadata.set("step", "tts").set("ttsProgress", 0);
        const segments: Buffer[] = [];
        const BATCH_SIZE = 3;

        for (let i = 0; i < messages.length; i += BATCH_SIZE) {
          const batch = messages.slice(i, i + BATCH_SIZE);
          const batchResults = await Promise.all(
            batch.map((msg) => {
              const voiceId = voiceMap.get(msg.speakerId);
              if (!voiceId)
                throw new Error(
                  `No voice mapping for speaker ${msg.speakerId}`
                );
              return retry.onThrow(
                async () => generateSpeech(msg.content, voiceId),
                { maxAttempts: 3, factor: 1.8, minTimeoutInMs: 500 }
              );
            })
          );
          segments.push(...batchResults);
          metadata.set(
            "ttsProgress",
            (Math.min(i + BATCH_SIZE, messages.length) / messages.length) * 100
          );
          logger.info(
            `TTS progress: ${Math.min(i + BATCH_SIZE, messages.length)}/${messages.length}`
          );
        }

        return segments;
      })(),
    ]);

    // 3. Stitch audio segments
    logger.info("Stitching audio segments", { count: audioSegments.length });
    const { buffer: audioBuffer, durationSeconds } =
      await stitchAudioSegments(audioSegments);

    // 4. Upload stitched audio to Convex storage
    metadata.set("step", "upload");
    const audioUploadUrl: string = await convexMutation(
      internal.storage.generateUploadUrl,
      {}
    );
    const audioUploadResponse = await fetch(audioUploadUrl, {
      method: "POST",
      headers: { "Content-Type": "audio/mpeg" },
      body: new Uint8Array(audioBuffer),
    });
    const { storageId: audioStorageId } =
      (await audioUploadResponse.json()) as {
        storageId: string;
      };

    // 5. Write remaining results back to Convex
    if (coverImageId) {
      await convexMutation(internal.episodes.patchCoverImage, {
        episodeId,
        coverImageId,
      });
    }

    await convexMutation(internal.episodes.patchAudio, {
      episodeId,
      audioStorageId: audioStorageId as Id<"_storage">,
      duration: Math.round(durationSeconds),
    });

    metadata.set("step", "complete");

    logger.info("Episode processing complete", {
      episodeId,
      durationSeconds,
      audioSizeBytes: audioBuffer.length,
    });

    return { success: true, episodeId, durationSeconds };
  },
});
