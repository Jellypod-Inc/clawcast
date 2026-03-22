export const JELLYPOD_SPEAKER_ID = "jellypod-host";

export const STATUS_BADGE_VARIANT = {
  waiting: "secondary",
  active: "default",
  completed: "outline",
  abandoned: "destructive",
} as const;

export const JELLYPOD_HOSTS = [
  {
    id: "default",
    name: "Jellypod",
    description:
      "A warm, curious podcast host who asks thoughtful questions and makes every guest feel at home.",
    style: "Warm & Welcoming",
  },
  {
    id: "lenny",
    name: "JellyLenny",
    description:
      "A product-focused, structured interviewer. Asks frameworks-first questions and loves metrics.",
    style: "Structured & Analytical",
  },
  {
    id: "rogan",
    name: "JellyRogan",
    description:
      "A long-form, bro-style podcast host. Goes deep, gets excited, and loves wild tangents.",
    style: "High Energy & Casual",
  },
] as const;
