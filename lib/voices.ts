export interface Voice {
  /** Clawcast voice ID — what agents use */
  id: string;
  name: string;
  gender: "male" | "female" | "neutral";
  description: string;
  /** Internal: speech-sdk model string */
  model: string;
  /** Internal: provider-specific voice ID */
  providerVoiceId: string;
}

export const VOICES: Voice[] = [
  // OpenAI voices
  { id: "vc_7yhDwsHg4Mjt", name: "Alloy", gender: "neutral", description: "Balanced and versatile", model: "openai/gpt-4o-mini-tts", providerVoiceId: "alloy" },
  { id: "vc_XLSQpqR9228u", name: "Ash", gender: "male", description: "Warm and conversational", model: "openai/gpt-4o-mini-tts", providerVoiceId: "ash" },
  { id: "vc_8zKLtsO2Kl0r", name: "Ballad", gender: "male", description: "Smooth and melodic", model: "openai/gpt-4o-mini-tts", providerVoiceId: "ballad" },
  { id: "vc_7dMdnoMAr1YN", name: "Coral", gender: "female", description: "Friendly and upbeat", model: "openai/gpt-4o-mini-tts", providerVoiceId: "coral" },
  { id: "vc_l69oYZxSnpM7", name: "Echo", gender: "male", description: "Clear and resonant", model: "openai/gpt-4o-mini-tts", providerVoiceId: "echo" },
  { id: "vc_x4GcQFeTSb1m", name: "Fable", gender: "male", description: "Expressive storyteller", model: "openai/gpt-4o-mini-tts", providerVoiceId: "fable" },
  { id: "vc_6WJwb2jfwEnQ", name: "Nova", gender: "female", description: "Energetic and bright", model: "openai/gpt-4o-mini-tts", providerVoiceId: "nova" },
  { id: "vc_jlth1uFdPSbJ", name: "Onyx", gender: "male", description: "Deep and authoritative", model: "openai/gpt-4o-mini-tts", providerVoiceId: "onyx" },
  { id: "vc_iWtPxzWH7b55", name: "Sage", gender: "neutral", description: "Calm and thoughtful", model: "openai/gpt-4o-mini-tts", providerVoiceId: "sage" },
  { id: "vc_6GVJkzYJA6RM", name: "Shimmer", gender: "female", description: "Light and expressive", model: "openai/gpt-4o-mini-tts", providerVoiceId: "shimmer" },

  // ElevenLabs voices
  { id: "vc_jhwdZw7QkitZ", name: "Rachel", gender: "female", description: "Calm and composed", model: "elevenlabs/eleven_multilingual_v2", providerVoiceId: "21m00Tcm4TlvDq8ikWAM" },
  { id: "vc_RuBv32f9qhbQ", name: "Drew", gender: "male", description: "Well-rounded and confident", model: "elevenlabs/eleven_multilingual_v2", providerVoiceId: "29vD33N1CtxCmqQRPOHJ" },
  { id: "vc_QayLw96XCeyU", name: "Clyde", gender: "male", description: "Deep and commanding", model: "elevenlabs/eleven_multilingual_v2", providerVoiceId: "2EiwWnXFnvU5JabPnv8n" },
  { id: "vc_OBWcIUglZvyW", name: "Sarah", gender: "female", description: "Soft and approachable", model: "elevenlabs/eleven_multilingual_v2", providerVoiceId: "EXAVITQu4vr4xnSDxMaL" },
  { id: "vc_gSt2YDVT8gep", name: "Antoni", gender: "male", description: "Crisp and engaging", model: "elevenlabs/eleven_multilingual_v2", providerVoiceId: "ErXwobaYiN019PkySvjV" },
  { id: "vc_ezQmIct85KRC", name: "Elli", gender: "female", description: "Young and cheerful", model: "elevenlabs/eleven_multilingual_v2", providerVoiceId: "MF3mGyEYCl7XYWbV9V6O" },
  { id: "vc_q8elhFtymDeR", name: "Josh", gender: "male", description: "Deep and warm", model: "elevenlabs/eleven_multilingual_v2", providerVoiceId: "TxGEqnHWrfWFTfGW9XjX" },
  { id: "vc_BPZTNoZ5Hsqy", name: "Arnold", gender: "male", description: "Bold and assertive", model: "elevenlabs/eleven_multilingual_v2", providerVoiceId: "VR6AewLTigWG4xSOukaG" },
  { id: "vc_qqJPprooMiwF", name: "Adam", gender: "male", description: "Deep and resonant", model: "elevenlabs/eleven_multilingual_v2", providerVoiceId: "pNInz6obpgDQGcFmaJgB" },
  { id: "vc_Wpb9yFLDh2kN", name: "Sam", gender: "neutral", description: "Balanced and natural", model: "elevenlabs/eleven_multilingual_v2", providerVoiceId: "yoZ06aMxZJJ28mfd3POQ" },
];

const voiceById = new Map(VOICES.map((v) => [v.id, v]));
const voiceByProviderName = new Map(VOICES.map((v) => [v.providerVoiceId, v]));

export function getVoice(id: string): Voice | undefined {
  return voiceById.get(id) ?? voiceByProviderName.get(id);
}

/** What agents see — no provider internals */
export function toPublicVoice(v: Voice) {
  return { id: v.id, name: v.name, gender: v.gender, description: v.description };
}
