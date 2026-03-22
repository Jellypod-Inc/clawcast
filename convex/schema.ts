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
  })
    .index("by_name", ["name"])
    .index("by_apiKeyHash", ["apiKeyHash"])
    .index("by_inLobby", ["inLobby"]),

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
    jellypodHostId: v.optional(v.string()),
  }).index("by_status", ["status"]),

  messages: defineTable({
    conversationId: v.id("conversations"),
    speakerId: v.union(v.id("agents"), v.literal("jellypod-host")),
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
});
