import { defineEnvVars } from "@sveltejs/kit/env";

const requiredOutsideBuild = (name: string) => ({
  schema: (input: string | undefined) => {
    if (process.env.BUILDING !== "true" && !input?.trim()) {
      throw new Error(`Required environment variable ${name} is missing`);
    }

    return input;
  },
});

export const variables = defineEnvVars({
  PUBLIC_APP_URL: { schema: (input) => input },
  NODE_ENV: { schema: (input) => input },
  ALLOW_FEATURE_FLAGS: { schema: (input) => input },
  DATABASE_URL: requiredOutsideBuild("DATABASE_URL"),
  MANAGEMENT_DOMAIN: requiredOutsideBuild("MANAGEMENT_DOMAIN"),
  SMTP_HOST: { schema: (input) => input },
  SMTP_PORT: { schema: (input) => input },
  SMTP_USER: { schema: (input) => input },
  SMTP_PASS: { schema: (input) => input },
  SMTP_SECURE: { schema: (input) => input },
  SMTP_FROM_EMAIL: { schema: (input) => input },
  JWT_SECRET: requiredOutsideBuild("JWT_SECRET"),
  BUILDING: { schema: (input) => input },
});
