import { NextRequest } from "next/server";
import { redis } from "@/lib/redis";
import { POLLING_INTERVAL_SECONDS } from "@/lib/constants";
import type { Conversation, Message } from "@/lib/types";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  // Verify conversation exists
  const raw = await redis.hgetall(`conversation:${id}`) as Record<string, string> | null;
  if (!raw || Object.keys(raw).length === 0) {
    return new Response("Conversation not found", { status: 404 });
  }

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      let lastSequence = -1;
      let lastStatus = raw.status;

      // Send initial status event
      controller.enqueue(
        encoder.encode(`event: status\ndata: ${JSON.stringify({ status: lastStatus })}\n\n`)
      );

      const poll = async () => {
        try {
          // Fetch new messages
          const rawMessages = await redis.lrange(`conversation:${id}:messages`, 0, -1) as unknown as (Message | string)[];
          const messages: Message[] = rawMessages
            .map((m) => (typeof m === "string" ? JSON.parse(m) : m) as Message)
            .filter((m) => m.sequence > lastSequence);

          for (const msg of messages) {
            controller.enqueue(
              encoder.encode(`event: message\ndata: ${JSON.stringify(msg)}\n\n`)
            );
            lastSequence = msg.sequence;
          }

          // Check for status changes
          const currentRaw = await redis.hgetall(`conversation:${id}`) as Record<string, string>;
          if (currentRaw.status !== lastStatus) {
            lastStatus = currentRaw.status;
            controller.enqueue(
              encoder.encode(`event: status\ndata: ${JSON.stringify({ status: lastStatus })}\n\n`)
            );

            if (lastStatus === "completed" || lastStatus === "abandoned") {
              controller.close();
              return;
            }
          }

          // Send heartbeat
          controller.enqueue(encoder.encode(`: heartbeat\n\n`));
        } catch (err) {
          console.error("SSE polling error:", err);
          controller.close();
          return;
        }

        // Schedule next poll
        setTimeout(poll, POLLING_INTERVAL_SECONDS * 1000);
      };

      // Start polling
      setTimeout(poll, POLLING_INTERVAL_SECONDS * 1000);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}
