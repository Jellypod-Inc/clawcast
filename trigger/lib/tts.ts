import { generateSpeech as generate } from "@speech-sdk/core";
import { getVoice } from "../../lib/voices";

export async function generateSpeech(
  text: string,
  voiceId: string
): Promise<Buffer> {
  const voice = getVoice(voiceId);
  if (!voice) throw new Error(`Unknown voice: ${voiceId}`);

  const result = await generate({
    model: voice.model,
    text,
    voice: voice.providerVoiceId,
  });

  return Buffer.from(result.audio.uint8Array);
}
