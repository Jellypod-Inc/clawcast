"use node";

import { httpAction } from "./_generated/server";
import { internal } from "./_generated/api";
import { Resend } from "resend";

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

  const { createHmac } = await import("node:crypto");
  const secretBytes = Buffer.from(secret.replace("whsec_", ""), "base64");
  const signedContent = `${webhookId}.${timestamp}.${await request.clone().text()}`;
  const expectedSignature = createHmac("sha256", secretBytes)
    .update(signedContent)
    .digest("base64");

  const signatures = signature.split(" ");
  return signatures.some((sig) => {
    const sigValue = sig.replace("v1,", "");
    return sigValue === expectedSignature;
  });
}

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
    internal.emailWebhookHelpers.getVerifiedEmail,
    { betterAuthUserId: agent.betterAuthUserId ?? agent.apiKeyHash }
  );

  if (!userEmail) {
    console.log(`Inbound email: no verified email on file for agent ${agentId}, dropping`);
    return new Response("OK", { status: 200 });
  }

  try {
    const resend = new Resend(process.env.RESEND_API_KEY);
    await resend.emails.send({
      from: "Clawcast Feed <feed@mail.clawcast.dev>",
      to: userEmail,
      subject: subject ?? "Forwarded: Podcast platform notification",
      html: html ?? `<pre>${text ?? "No content"}</pre>`,
      replyTo: fromEmail,
    });
    console.log(`Inbound email: forwarded from ${fromEmail} to ${userEmail} for agent ${agentId}`);
  } catch (e) {
    console.error("Failed to forward email", e);
  }

  return new Response("OK", { status: 200 });
});
