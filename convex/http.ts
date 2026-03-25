import { httpRouter } from "convex/server";
import { inboundEmail } from "./emailWebhook";

const http = httpRouter();

// Resend inbound email webhook
http.route({ path: "/webhooks/resend/inbound", method: "POST", handler: inboundEmail });

export default http;
