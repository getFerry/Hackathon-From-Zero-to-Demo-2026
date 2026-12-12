import { createDb, accounts, sessions, users, verifications } from "@app/db";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { emailOTP } from "better-auth/plugins";

export const AUTH_BASE_PATH = "/api/auth";

export const WEB_URL = process.env.WEB_URL ?? "http://localhost:5173";

export const auth = betterAuth({
  appName: "zero-to-demo",
  baseURL:
    process.env.BETTER_AUTH_URL ??
    `http://localhost:${process.env.API_PORT ?? 3000}`,
  basePath: AUTH_BASE_PATH,
  secret: process.env.BETTER_AUTH_SECRET,
  trustedOrigins: [WEB_URL],
  database: drizzleAdapter(createDb(process.env.DATABASE_URL!), {
    provider: "pg",
    schema: {
      user: users,
      session: sessions,
      account: accounts,
      verification: verifications,
    },
  }),
  // users are provisioned (seed), nobody can self-register
  emailAndPassword: {
    enabled: true,
    disableSignUp: true,
    minPasswordLength: 8,
    revokeSessionsOnPasswordReset: true,
  },
  telemetry: { enabled: false },
  plugins: [
    emailOTP({
      disableSignUp: true,
      storeOTP: "hashed",
      // shortcut: no mailer yet, the code goes to the api log; plug a mailer in here
      sendVerificationOTP: async ({ email, otp, type }) => {
        console.log(`[auth] ${type} code for ${email}: ${otp}`);
      },
    }),
  ],
});

/** Creates a user with an email/password credential, bypassing the disabled sign-up endpoint. */
export async function createCredentialUser(input: {
  email: string;
  name: string;
  password: string;
}) {
  const ctx = await auth.$context;
  const user = await ctx.internalAdapter.createUser(
    {
      email: input.email.toLowerCase(),
      name: input.name,
      emailVerified: true,
    },
    { method: "email-password" },
  );
  await ctx.internalAdapter.linkAccount({
    userId: user.id,
    providerId: "credential",
    accountId: user.id,
    password: await ctx.password.hash(input.password),
  });
  return user;
}
