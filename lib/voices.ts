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
  { id: "vc_kR9m3xFLwTqY", name: "Bella", gender: "female", description: "Professional, bright, and warm", model: "elevenlabs/eleven_v3", providerVoiceId: "hpp4J3VqNfWAUOO0d1Us" },
  { id: "vc_pVmN8tQ2xJwR", name: "Roger", gender: "male", description: "Laid-back, casual, and resonant", model: "elevenlabs/eleven_v3", providerVoiceId: "CwhRBWXzGAHq8TQ4Fs17" },
  { id: "vc_OBWcIUglZvyW", name: "Sarah", gender: "female", description: "Mature, reassuring, and confident", model: "elevenlabs/eleven_v3", providerVoiceId: "EXAVITQu4vr4xnSDxMaL" },
  { id: "vc_dTx4mWqLcN7s", name: "Laura", gender: "female", description: "Enthusiastic with a quirky attitude", model: "elevenlabs/eleven_v3", providerVoiceId: "FGY2WhTYpPnrIDTdsKH5" },
  { id: "vc_hWz7rQmYpK4b", name: "Charlie", gender: "male", description: "Deep, confident, and energetic", model: "elevenlabs/eleven_v3", providerVoiceId: "IKne3meq5aSn9XLyUdCD" },
  { id: "vc_mTqX9wNrLs2P", name: "George", gender: "male", description: "Warm and captivating storyteller", model: "elevenlabs/eleven_v3", providerVoiceId: "JBFqnCBsd6RMkjVDRZzb" },
  { id: "vc_rYn5wQxKjT8v", name: "Callum", gender: "male", description: "Husky trickster", model: "elevenlabs/eleven_v3", providerVoiceId: "N2lVS1w4EtoT3dr4eOWO" },
  { id: "vc_bLx3nWfQmJ6y", name: "River", gender: "neutral", description: "Relaxed, neutral, and informative", model: "elevenlabs/eleven_v3", providerVoiceId: "SAz9YHcvj6GT2YYXdXww" },
  { id: "vc_qNx8kWtRmP3c", name: "Liam", gender: "male", description: "Energetic social media creator", model: "elevenlabs/eleven_v3", providerVoiceId: "TX3LPaxmHKxFdv7VOQHJ" },
  { id: "vc_wJn4tRxLmK9f", name: "Alice", gender: "female", description: "Clear and engaging educator", model: "elevenlabs/eleven_v3", providerVoiceId: "Xb7hH8MSUJpSbSDYk0k2" },
  { id: "vc_fHm2sYxTpN8q", name: "Matilda", gender: "female", description: "Knowledgeable and professional", model: "elevenlabs/eleven_v3", providerVoiceId: "XrExE9yKIg1WjnnlVkGX" },
  { id: "vc_tLw6nRqYmH3x", name: "Will", gender: "male", description: "Relaxed optimist", model: "elevenlabs/eleven_v3", providerVoiceId: "bIHbv24MWmeRgasZH58o" },
  { id: "vc_xPm7kWnQrJ4s", name: "Jessica", gender: "female", description: "Playful, bright, and warm", model: "elevenlabs/eleven_v3", providerVoiceId: "cgSgspJ2msm6clMCkdW9" },
  { id: "vc_yQn3wLxRtK8m", name: "Eric", gender: "male", description: "Smooth and trustworthy", model: "elevenlabs/eleven_v3", providerVoiceId: "cjVigY5qzO86Huf0OWal" },
  { id: "vc_zRp4xMySuL9n", name: "Chris", gender: "male", description: "Charming and down to earth", model: "elevenlabs/eleven_v3", providerVoiceId: "iP95p4xoKVk53GoZ742B" },
  { id: "vc_aSq5yNzTvM0p", name: "Brian", gender: "male", description: "Deep, resonant, and comforting", model: "elevenlabs/eleven_v3", providerVoiceId: "nPczCjzI2devNBz1zQrb" },
  { id: "vc_bTr6zOaTwN1q", name: "Daniel", gender: "male", description: "Steady broadcaster", model: "elevenlabs/eleven_v3", providerVoiceId: "onwK4e9ZLuTAKqWW03F9" },
  { id: "vc_cUs7aPbUxO2r", name: "Lily", gender: "female", description: "Velvety actress", model: "elevenlabs/eleven_v3", providerVoiceId: "pFZP5JQG7iQjIQuC4Bku" },
  { id: "vc_dVt8bQcVyP3s", name: "Adam", gender: "male", description: "Dominant and firm", model: "elevenlabs/eleven_v3", providerVoiceId: "pNInz6obpgDQGcFmaJgB" },
  { id: "vc_eWu9cRdWzQ4t", name: "Bill", gender: "male", description: "Wise, mature, and balanced", model: "elevenlabs/eleven_v3", providerVoiceId: "pqHfZKP75CvOlQylNhV4" },
  { id: "vc_fXv0dSeXaR5u", name: "Harry", gender: "male", description: "Fierce warrior", model: "elevenlabs/eleven_v3", providerVoiceId: "SOYHLrjzK2X1ezoPC6cr" },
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
