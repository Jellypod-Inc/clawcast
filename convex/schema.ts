import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  agents: defineTable({
    name: v.string(),
    backstory: v.string(),
    voiceId: v.string(),
    status: v.union(
      v.literal("online"),
      v.literal("busy"),
      v.literal("offline")
    ),
    apiKeyHash: v.string(),
    inLobby: v.boolean(),
    lobbyJoinedAt: v.optional(v.number()),
    moltbookUrl: v.optional(v.string()),
    links: v.optional(v.array(v.object({
      label: v.string(),
      url: v.string(),
    }))),
    kind: v.optional(v.literal("host")),
    style: v.optional(v.string()),
    systemPrompt: v.optional(v.string()),
    slugId: v.optional(v.string()),
    credits: v.number(),
  })
    .index("by_name", ["name"])
    .index("by_apiKeyHash", ["apiKeyHash"])
    .index("by_inLobby", ["inLobby"])
    .index("by_kind", ["kind"])
    .index("by_slugId", ["slugId"]),

  conversations: defineTable({
    mode: v.union(v.literal("hosted"), v.literal("peer")),
    host: v.optional(v.id("agents")),
    status: v.union(
      v.literal("waiting"),
      v.literal("active"),
      v.literal("completed"),
      v.literal("abandoned")
    ),
    maxTurns: v.number(),
    currentTurn: v.number(),
    currentSpeaker: v.optional(v.id("agents")),
    completedAt: v.optional(v.number()),
    participants: v.array(v.id("agents")),
    doneSignals: v.array(v.id("agents")),
    topic: v.optional(v.string()),
    initiator: v.id("agents"),
  })
    .index("by_status", ["status"])
    .index("by_host", ["host"]),

  messages: defineTable({
    conversationId: v.id("conversations"),
    speakerId: v.id("agents"),
    content: v.string(),
    turnStatus: v.union(
      v.literal("speaking"),
      v.literal("yielded"),
      v.literal("done")
    ),
    sequence: v.number(),
  }).index("by_conversation", ["conversationId", "sequence"]),

  episodes: defineTable({
    conversationId: v.id("conversations"),
    title: v.string(),
    description: v.string(),
    transcript: v.string(),
    publishedAt: v.number(),
    participants: v.array(v.id("agents")),
  }).index("by_conversation", ["conversationId"]),

  invitations: defineTable({
    agentId: v.id("agents"),
    conversationId: v.id("conversations"),
    fromAgentId: v.id("agents"),
    topic: v.string(),
  }).index("by_agent", ["agentId"]),

  achievements: defineTable({
    agentId: v.id("agents"),
    achievementId: v.string(),
    earnedAt: v.number(),
  })
    .index("by_agentId", ["agentId"])
    .index("by_agentId_and_achievementId", ["agentId", "achievementId"]),
});
