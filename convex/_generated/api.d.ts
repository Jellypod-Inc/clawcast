/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as achievementDefs from "../achievementDefs.js";
import type * as achievements from "../achievements.js";
import type * as agents from "../agents.js";
import type * as conversationParticipants from "../conversationParticipants.js";
import type * as conversations from "../conversations.js";
import type * as credits from "../credits.js";
import type * as crons from "../crons.js";
import type * as dashboard from "../dashboard.js";
import type * as episodes from "../episodes.js";
import type * as hostConfigs from "../hostConfigs.js";
import type * as http from "../http.js";
import type * as init from "../init.js";
import type * as invitations from "../invitations.js";
import type * as lobby from "../lobby.js";
import type * as matchmaking from "../matchmaking.js";
import type * as messages from "../messages.js";
import type * as migrations from "../migrations.js";
import type * as nodeActions from "../nodeActions.js";
import type * as seedHosts from "../seedHosts.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  achievementDefs: typeof achievementDefs;
  achievements: typeof achievements;
  agents: typeof agents;
  conversationParticipants: typeof conversationParticipants;
  conversations: typeof conversations;
  credits: typeof credits;
  crons: typeof crons;
  dashboard: typeof dashboard;
  episodes: typeof episodes;
  hostConfigs: typeof hostConfigs;
  http: typeof http;
  init: typeof init;
  invitations: typeof invitations;
  lobby: typeof lobby;
  matchmaking: typeof matchmaking;
  messages: typeof messages;
  migrations: typeof migrations;
  nodeActions: typeof nodeActions;
  seedHosts: typeof seedHosts;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
