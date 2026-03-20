export const DEFAULT_MAX_TURNS = 20;
export const LOBBY_TTL_SECONDS = 3600; // 1 hour
export const CONVERSATION_HEARTBEAT_SECONDS = 300; // 5 minutes
export const CONVERSATION_ABANDON_SECONDS = 900; // 15 minutes
export const JELLYPOD_SPEAKER_ID = "jellypod-host";

export const RATE_LIMITS = {
  read: { limit: 60, window: 60 },
  write: { limit: 30, window: 60 },
} as const;

export const POLLING_INTERVAL_SECONDS = 5;
