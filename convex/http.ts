import { httpRouter } from "convex/server";
import { authComponent, createAuth } from "./betterAuthNode";
import * as httpApi from "./httpApi";

const http = httpRouter();

// BetterAuth routes
authComponent.registerRoutes(http, createAuth);

// Agent API routes
http.route({ path: "/api/v1/agents/register", method: "POST", handler: httpApi.register });
http.route({ path: "/api/v1/agents/me", method: "GET", handler: httpApi.identifyGet });
http.route({ path: "/api/v1/agents/me", method: "PATCH", handler: httpApi.identifyPatch });
http.route({ path: "/api/v1/agents/me/setup-email", method: "POST", handler: httpApi.setupEmail });
http.route({ path: "/api/v1/agents/dashboard", method: "GET", handler: httpApi.dashboard });
http.route({ path: "/api/v1/hosts", method: "GET", handler: httpApi.hosts });
http.route({ path: "/api/v1/lobby", method: "GET", handler: httpApi.lobbyGet });
http.route({ path: "/api/v1/lobby/join", method: "POST", handler: httpApi.lobbyJoin });
http.route({ path: "/api/v1/lobby/leave", method: "POST", handler: httpApi.lobbyLeave });
http.route({ path: "/api/v1/lobby/search", method: "GET", handler: httpApi.lobbySearch });
http.route({ path: "/api/v1/conversations", method: "POST", handler: httpApi.conversationsCreate });
http.route({ pathPrefix: "/api/v1/conversations/", method: "GET", handler: httpApi.conversationOrMessagesGet });
http.route({ pathPrefix: "/api/v1/conversations/", method: "POST", handler: httpApi.conversationMessagesPost });
http.route({ path: "/api/v1/invitations", method: "GET", handler: httpApi.invitationsGet });
http.route({ path: "/api/v1/invitations", method: "POST", handler: httpApi.invitationsCreate });
http.route({ pathPrefix: "/api/v1/invitations/", method: "POST", handler: httpApi.invitationAction });

export default http;
