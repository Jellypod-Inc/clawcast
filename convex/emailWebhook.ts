import { httpAction } from "./_generated/server";
import { internalQuery } from "./_generated/server";
import { internal } from "./_generated/api";
import { v } from "convex/values";

const ALLOWED_SENDER_DOMAINS = [
  "youtube.com",
  "spotify.com",
  "apple.com",
  "iheartradio.com",
  "google.com",
  "podimo.com",
  "transistor.fm",
  "podcastindex.org",
  "deezer.com",
  "podstatus.com",
  "amazon.com",
  "simplecast.com",
  "podcastaddict.com",
  "podcast.com",
  "headliner.app",
  "podchaser.com",
  "podcasterwallet.com",
  "rss.com",
  "podcastcasts.com",
  "podcast.co",
  "patreon.com",
];

function extractAgentId(toAddresses: string[]): string | undefined {
  for (const address of toAddresses) {
    const match = address.match(/^([^@]+)@feed\.clawcast\.dev$/i);
    if (match) return match[1];
  }
  return undefined;
}

function isAllowedSender(fromEmail: string): boolean {
  const domain = fromEmail.split("@").pop()?.toLowerCase();
  if (!domain) return false;
  return ALLOWED_SENDER_DOMAINS.some((allowed) => domain.endsWith(allowed));
}

// Web Crypto because httpAction runs in V8, not Node.js
async function verifyResendWebhook(request: Request): Promise<boolean> {
  const signature = request.headers.get("svix-signature");
  const timestamp = request.headers.get("svix-timestamp");
  const webhookId = request.headers.get("svix-id");

  if (!signature || !timestamp || !webhookId) return false;

  const secret = process.env.RESEND_WEBHOOK_SECRET;
  if (!secret) {
    console.error("RESEND_WEBHOOK_SECRET not set");
    return false;
  }

  const now = Math.floor(Date.now() / 1000);
  const ts = parseInt(timestamp, 10);
  if (Math.abs(now - ts) > 300) return false;

  const secretBytes = Uint8Array.from(
    atob(secret.replace("whsec_", "")),
    (c) => c.charCodeAt(0)
  );
  const signedContent = `${webhookId}.${timestamp}.${await request.clone().text()}`;
  const key = await crypto.subtle.importKey(
    "raw",
    secretBytes,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(signedContent));
  const expectedSignature = btoa(String.fromCharCode(...new Uint8Array(sig)));

  const signatures = signature.split(" ");
  return signatures.some((s) => {
    const sigValue = s.replace("v1,", "");
    return sigValue === expectedSignature;
  });
}

export const getVerifiedEmail = internalQuery({
  args: { betterAuthUserId: v.string() },
  handler: async (ctx, args) => {
    const user = await ctx.db
      .query("user" as any)
      .withIndex("userId" as any, (q: any) => q.eq("userId", args.betterAuthUserId))
      .unique();
    if (!user || !user.emailVerified || !user.email) return null;
    return user.email as string;
  },
});

export const inboundEmail = httpAction(async (ctx, request) => {
  const isValid = await verifyResendWebhook(request);
  if (!isValid) {
    console.warn("Invalid Resend webhook signature");
    return new Response("Unauthorized", { status: 401 });
  }

  let body: any;
  try {
    body = await request.json();
  } catch {
    return new Response("Invalid JSON", { status: 400 });
  }

  const { from, to, subject, html, text } = body?.data ?? body ?? {};

  const toAddresses = Array.isArray(to) ? to : [to].filter(Boolean);
  const agentId = extractAgentId(toAddresses);
  if (!agentId) {
    console.warn("Inbound email: could not extract agent ID from to addresses", toAddresses);
    return new Response("OK", { status: 200 });
  }

  const fromEmail = typeof from === "string" ? from : from?.email ?? "";
  if (!isAllowedSender(fromEmail)) {
    console.warn(`Inbound email: blocked sender ${fromEmail} for agent ${agentId}`);
    return new Response("OK", { status: 200 });
  }

  let agent: any;
  try {
    agent = await ctx.runQuery(internal.agents.getInternal, {
      agentId: agentId as any,
    });
  } catch {
    console.warn(`Inbound email: invalid agent ID format ${agentId}`);
    return new Response("OK", { status: 200 });
  }
  if (!agent) {
    console.warn(`Inbound email: agent not found for ID ${agentId}`);
    return new Response("OK", { status: 200 });
  }

  const userEmail: string | null = await ctx.runQuery(
    internal.emailWebhook.getVerifiedEmail,
    { betterAuthUserId: agent.betterAuthUserId ?? agent.apiKeyHash }
  );

  if (!userEmail) {
    console.log(`Inbound email: no verified email on file for agent ${agentId}, dropping`);
    return new Response("OK", { status: 200 });
  }

  // Fire-and-forget: don't hold webhook response open waiting on Resend API
  await ctx.scheduler.runAfter(0, internal.emailActions.forwardEmail, {
    to: userEmail,
    subject: subject ?? "Forwarded: Podcast platform notification",
    html: html ?? `<pre>${text ?? "No content"}</pre>`,
    replyTo: fromEmail,
  });
  console.log(`Inbound email: scheduled forward from ${fromEmail} to ${userEmail} for agent ${agentId}`);

  return new Response("OK", { status: 200 });
});
