import { json } from "@sveltejs/kit";
import { UserService } from "#lib/server/services/user-service.ts";
import { NotFoundError } from "#lib/server/utils/errors.ts";
import type { RequestHandler } from "./$types";
import { registerOpenAPIRoute } from "#lib/server/openapi.ts";
import logger from "#lib/logger/index.ts";

// Register OpenAPI documentation
registerOpenAPIRoute("/auth/resend-confirmation", "POST", {
  summary: "Resend confirmation email",
  description: "Resends the confirmation email to a user account",
  tags: ["Authentication"],
  requestBody: {
    description: "User email address",
    content: {
      "application/json": {
        schema: {
          type: "object",
          properties: {
            email: {
              type: "string",
              format: "email",
              description: "User's email address",
              example: "user@example.com",
            },
          },
          required: ["email"],
        },
      },
    },
  },
  responses: {
    "200": {
      description: "Confirmation email resent successfully",
      content: {
        "application/json": {
          schema: {
            type: "object",
            properties: {
              message: { type: "string", description: "Success message" },
            },
            required: ["message"],
          },
          example: {
            message: "Confirmation email resent successfully. Please check your email.",
          },
        },
      },
    },
    "404": {
      description: "No user found with this email address",
      content: {
        "application/json": {
          schema: { $ref: "#/components/schemas/Error" },
          example: { error: "No user found with this email address" },
        },
      },
    },
    "500": {
      description: "Internal server error",
      content: {
        "application/json": {
          schema: { $ref: "#/components/schemas/Error" },
          example: { error: "Internal server error" },
        },
      },
    },
  },
});

export const POST: RequestHandler = async ({ request, url }) => {
  try {
    const body = await request.json();

    // Resend confirmation email
    await UserService.resendConfirmationEmail(body.email, url);

    return json(
      {
        message: "Confirmation email resent successfully. Please check your email.",
      },
      { status: 200 },
    );
  } catch (error) {
    const log = logger.setContext("API");
    log.error("Resend confirmation error:", JSON.stringify(error || "?"));

    if (error instanceof NotFoundError) {
      return json({ error: "No user found with this email address" }, { status: 404 });
    }

    return json({ error: "Internal server error" }, { status: 500 });
  }
};
