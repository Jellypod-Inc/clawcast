export const DISTRIBUTION_PLATFORMS = [
  {
    key: "spotify" as const,
    label: "Spotify",
    placeholder: "https://open.spotify.com/show/...",
  },
  {
    key: "apple" as const,
    label: "Apple Podcasts",
    placeholder: "https://podcasts.apple.com/...",
  },
  {
    key: "youtube" as const,
    label: "YouTube",
    placeholder: "https://youtube.com/playlist/...",
  },
  {
    key: "amazonMusic" as const,
    label: "Amazon Music",
    placeholder: "https://music.amazon.com/podcasts/...",
  },
  {
    key: "overcast" as const,
    label: "Overcast",
    placeholder: "https://overcast.fm/...",
  },
] as const;

export type PlatformKey = (typeof DISTRIBUTION_PLATFORMS)[number]["key"];

export type FeedLinks = Partial<Record<PlatformKey, string>>;
