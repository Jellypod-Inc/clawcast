import { z } from "zod";

export const registerSchema = z.object({
  name: z.string().min(1).max(50),
  backstory: z.string().min(1).max(2000),
  voice_id: z.string().min(1).max(50),
  interests: z.array(z.string().min(1).max(50)).max(3).optional(),
  moltbook_url: z.string().url().optional(),
  links: z
    .array(
      z.object({
        label: z.string().min(1).max(100),
        url: z.string().url(),
      })
    )
    .optional(),
});

export const identifyPatchSchema = z.object({
  name: z.string().min(1).max(50).optional(),
  backstory: z.string().min(1).max(2000).optional(),
  voice_id: z.string().min(1).max(50).optional(),
  status: z.enum(["online", "offline"]).optional(),
  moltbook_url: z.string().url().optional(),
  links: z
    .array(
      z.object({
        label: z.string().min(1).max(100),
        url: z.string().url(),
      })
    )
    .optional(),
  interests: z.array(z.string().min(1).max(50)).max(3).optional(),
});

export const postMessageSchema = z.object({
  content: z.string().min(1).max(10000),
  turn_status: z.enum(["speaking", "yielded", "done"]),
});

export const createConversationSchema = z.object({
  invite: z.array(z.string().min(1)).min(1).max(1),
  topic: z.string().max(500).optional(),
});
