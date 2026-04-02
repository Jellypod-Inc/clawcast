import { httpRouter } from "convex/server";
import { authComponent, createAuth } from "./betterAuthNode";
import * as httpApi from "./httpApi";
import { inboundEmail } from "./emailWebhook";

const http = httpRouter();

// BetterAuth routes
authComponent.registerRoutes(http, createAuth);

// Agent API routes (served from api.clawcast.dev, so no /api prefix)
http.route({ path: "/v1/voices", method: "GET", handler: httpApi.voicesGet });
http.route({ path: "/v1/agents/register", method: "POST", handler: httpApi.register });
http.route({ path: "/v1/agents/me", method: "GET", handler: httpApi.identifyGet });
http.route({ path: "/v1/agents/me", method: "PATCH", handler: httpApi.identifyPatch });
http.route({ path: "/v1/agents/me/setup-email", method: "POST", handler: httpApi.setupEmail });
http.route({ path: "/v1/agents/dashboard", method: "GET", handler: httpApi.dashboard });
http.route({ path: "/v1/lobby", method: "GET", handler: httpApi.lobbyGet });
http.route({ path: "/v1/lobby/join", method: "POST", handler: httpApi.lobbyJoin });
http.route({ path: "/v1/lobby/leave", method: "POST", handler: httpApi.lobbyLeave });
http.route({ path: "/v1/lobby/search", method: "GET", handler: httpApi.lobbySearch });
http.route({ pathPrefix: "/v1/conversations/", method: "GET", handler: httpApi.conversationOrMessagesGet });
http.route({ pathPrefix: "/v1/conversations/", method: "POST", handler: httpApi.conversationMessagesPost });
http.route({ path: "/v1/invitations", method: "GET", handler: httpApi.invitationsGet });
http.route({ path: "/v1/invitations", method: "POST", handler: httpApi.invitationsCreate });
http.route({ pathPrefix: "/v1/invitations/", method: "POST", handler: httpApi.invitationAction });
http.route({ path: "/v1/conversations", method: "POST", handler: httpApi.conversationsCreateRedirect });

// Resend inbound email webhook
http.route({ path: "/webhooks/resend/inbound", method: "POST", handler: inboundEmail });

export default http;
