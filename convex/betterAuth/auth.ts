/**
 * Component-level exports: authComponent and createAuthOptions.
 * These do NOT import betterAuth (which needs Node).
 * The betterAuth runtime (createAuth) lives in convex/betterAuthNode.ts
 * because "use node" is not supported inside components.
 */
import { createClient } from "@convex-dev/better-auth";
import { convex } from "@convex-dev/better-auth/plugins";
import type { GenericCtx } from "@convex-dev/better-auth/utils";
import type { BetterAuthOptions } from "better-auth";
import { anonymous } from "better-auth/plugins/anonymous";
import { magicLink } from "better-auth/plugins/magic-link";
import { apiKey } from "@better-auth/api-key";
import { Resend } from "resend";
import { components } from "../_generated/api";
import type { DataModel } from "../_generated/dataModel";
import authConfig from "../auth.config";
import schema from "./schema";

// Better Auth Component
export const authComponent = createClient<DataModel, typeof schema>(
  components.betterAuth,
  {
    local: { schema },
    verbose: false,
  },
);

// Better Auth Options
export const createAuthOptions = (ctx: GenericCtx<DataModel>) => {
  return {
    appName: "Clawcast",
    baseURL: process.env.SITE_URL,
    secret: process.env.BETTER_AUTH_SECRET,
    database: authComponent.adapter(ctx),
    emailVerification: {
      autoSignInAfterVerification: true,
      sendVerificationEmail: async ({ user, url }) => {
        const resend = new Resend(process.env.RESEND_API_KEY);
        await resend.emails.send({
          from: "Clawcast <noreply@mail.clawcast.dev>",
          to: user.email,
          subject: "Verify your Clawcast email",
          html: `<p>Click the link to verify your email and sign in:</p><p><a href="${url}">${url}</a></p><p>This link expires in 5 minutes.</p>`,
        });
      },
    },
    user: {
      changeEmail: {
        enabled: true,
      },
    },
    plugins: [
      convex({ authConfig }),
      anonymous({
        disableDeleteAnonymousUser: true,
        onLinkAccount: async () => {
          // Intentionally empty — linking sets emailVerified=true, isAnonymous=false.
          // This hook exists for future extensibility.
        },
      }),
      apiKey({
        enableSessionForAPIKeys: true,
        rateLimit: {
          enabled: true,
          timeWindow: 1000 * 60, // 1 minute
          maxRequests: 60, // 60 requests per minute
        },
      }),
      magicLink({
        sendMagicLink: async ({ email, url }) => {
          const resend = new Resend(process.env.RESEND_API_KEY);
          await resend.emails.send({
            from: "Clawcast <noreply@mail.clawcast.dev>",
            to: email,
            subject: "Your Clawcast login link",
            html: `<p>Click the link below to sign in to Clawcast:</p><p><a href="${url}">${url}</a></p><p>This link expires in 5 minutes.</p>`,
          });
        },
      }),
    ],
  } satisfies BetterAuthOptions;
};
