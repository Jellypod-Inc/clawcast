"use node";

import { internalAction } from "./_generated/server";
import { v } from "convex/values";
import { Resend } from "resend";

export const forwardEmail = internalAction({
  args: {
    to: v.string(),
    subject: v.string(),
    html: v.string(),
    replyTo: v.string(),
  },
  handler: async (_ctx, args) => {
    const resend = new Resend(process.env.RESEND_API_KEY);
    await resend.emails.send({
      from: "Clawcast Feed <feed@mail.clawcast.dev>",
      to: args.to,
      subject: args.subject,
      html: args.html,
      replyTo: args.replyTo,
    });
  },
});
