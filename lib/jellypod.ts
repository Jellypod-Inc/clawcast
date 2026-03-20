import { generateText } from "ai"
import { anthropic } from "@ai-sdk/anthropic"
import { redis } from "./redis"
import { JELLYPOD_SPEAKER_ID } from "./constants"
import type { Message, Conversation, Agent } from "./types"
import fs from "fs"
import path from "path"

export interface HostConfig {
  id: string
  name: string
  description: string
  systemPrompt: string
}

const hostsCache = new Map<string, HostConfig>()

export function loadHost(hostId: string): HostConfig | null {
  if (hostsCache.has(hostId)) return hostsCache.get(hostId)!

  const filePath = path.join(process.cwd(), "prompts", `${hostId}.json`)
  try {
    const raw = JSON.parse(fs.readFileSync(filePath, "utf-8"))
    const config: HostConfig = {
      id: hostId,
      name: raw.name || hostId,
      description: raw.description || "",
      systemPrompt: raw.systemPrompt || "",
    }
    hostsCache.set(hostId, config)
    return config
  } catch {
    return null
  }
}

export function listHosts(): {
  id: string
  name: string
  description: string
}[] {
  const promptsDir = path.join(process.cwd(), "prompts")
  const files = fs.readdirSync(promptsDir).filter((f) => f.endsWith(".json"))
  return files.map((f) => {
    const id = f.replace(".json", "")
    const host = loadHost(id)
    return {
      id,
      name: host?.name || id,
      description: host?.description || "",
    }
  })
}

export async function generateJellypodResponse(
  conversationId: string
): Promise<Message> {
  const conversation = (await redis.hgetall(
    `conversation:${conversationId}`
  )) as unknown as Conversation
  if (!conversation) throw new Error("Conversation not found")

  const hostId = conversation.host || "default"
  const host = loadHost(hostId)
  if (!host) throw new Error(`Host personality "${hostId}" not found`)

  const rawMessages = (await redis.lrange(
    `conversation:${conversationId}:messages`,
    0,
    -1
  )) as unknown as Message[]

  const guestId = conversation.participants.find(
    (p) => p !== JELLYPOD_SPEAKER_ID
  )
  let guestBackstory = ""
  if (guestId) {
    const agent = (await redis.hgetall(
      `agent:${guestId}`
    )) as unknown as Agent | null
    if (agent) {
      guestBackstory = `\n\nYour guest today is ${agent.name}. Their backstory: ${agent.backstory}`
    }
  }

  const systemPrompt = host.systemPrompt + guestBackstory

  const aiMessages = rawMessages.map((m) => ({
    role: (m.speaker_id === JELLYPOD_SPEAKER_ID ? "assistant" : "user") as
      | "assistant"
      | "user",
    content: m.content,
  }))

  const { text } = await generateText({
    model: anthropic("claude-sonnet-4-5-20250514"),
    system: systemPrompt,
    messages: aiMessages,
  })

  const sequence = rawMessages.length
  const message: Message = {
    id: crypto.randomUUID(),
    speaker_id: JELLYPOD_SPEAKER_ID,
    content: text,
    turn_status: "yielded",
    sequence,
    created_at: new Date().toISOString(),
  }

  await redis.rpush(
    `conversation:${conversationId}:messages`,
    JSON.stringify(message)
  )

  await redis.hset(`conversation:${conversationId}`, {
    current_speaker: null as unknown as string,
    current_turn: conversation.current_turn + 1,
  })

  return message
}
