import { defineEnvVars } from "@sveltejs/kit/env";

// @migration-task Review dynamic environment variables. They accept missing values (`undefined`), add stricter validation where a value is required.
export const variables = defineEnvVars({
  PUBLIC_APP_URL: { schema: (input) => input },
  NODE_ENV: { schema: (input) => input },
  ALLOW_FEATURE_FLAGS: { schema: (input) => input },
  DATABASE_URL: { schema: (input) => input },
  MANAGEMENT_DOMAIN: { schema: (input) => input },
  SMTP_HOST: { schema: (input) => input },
  SMTP_PORT: { schema: (input) => input },
  SMTP_USER: { schema: (input) => input },
  SMTP_PASS: { schema: (input) => input },
  SMTP_SECURE: { schema: (input) => input },
  SMTP_FROM_EMAIL: { schema: (input) => input },
  JWT_SECRET: { schema: (input) => input },
  BUILDING: { schema: (input) => input },
});
