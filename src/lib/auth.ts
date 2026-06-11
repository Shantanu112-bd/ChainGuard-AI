import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { prisma } from "./prisma";

export const auth = betterAuth({
  database: prismaAdapter(prisma, {
    provider: "postgresql",
  }),
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID || process.env.GITHUB_CLIENT_ID as string,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || process.env.GITHUB_CLIENT_SECRET as string,
    },
  },
  session: {
    expiresIn: 60 * 15, // 15 minutes TTL as per spec
    updateAge: 60 * 60 * 24, // 1 day
  },
});
