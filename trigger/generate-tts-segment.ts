import { schemaTask, queue } from "@trigger.dev/sdk/v3";
import { z } from "zod";
import { generateSpeech } from "./lib/tts";

const ttsQueue = queue({
  name: "tts-generation",
  concurrencyLimit: 5,
});

export const generateTtsSegment = schemaTask({
  id: "generate-tts-segment",
  schema: z.object({
    text: z.string(),
    voiceId: z.string(),
    sequence: z.number(),
  }),
  queue: ttsQueue,
  retry: {
    maxAttempts: 5,
    factor: 1.8,
    minTimeoutInMs: 6000,
    maxTimeoutInMs: 60_000,
  },
  run: async (payload) => {
    const audioBuffer = await generateSpeech(payload.text, payload.voiceId);
    // Return base64 since Trigger.dev serializes payloads as JSON
    return {
      sequence: payload.sequence,
      audioBase64: Buffer.from(audioBuffer).toString("base64"),
    };
  },
});
