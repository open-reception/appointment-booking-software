import { UserService } from "#lib/server/services/user-service.ts";
import { WebAuthnService } from "#lib/server/auth/webauthn-service.ts";
import { AuthenticationError, BackendError, ValidationError } from "#lib/server/utils/errors.ts";
import type { RequestHandler } from "./$types";
import { registerOpenAPIRoute } from "#lib/server/openapi.ts";
import { checkPermission } from "#lib/server/utils/permissions.ts";
import logger from "#lib/logger/index.ts";
import type { RedactedPasskey } from "#lib/types/passkeys.ts";

// Register OpenAPI documentation
registerOpenAPIRoute("/auth/passkeys", "GET", {
  summary: "Get WebAuthn passkeys for user account",
  description: "Allows authenticated users to get their WebAuthn keys",
  tags: ["Authentication"],
  responses: {
    "200": {
      description: "WebAuthn passkeys",
      content: {
        "application/json": {
          schema: {
            type: "object",
            properties: {
              id: { type: "string", description: "ID of the added passkey" },
              deviceName: { type: "string", description: "Recognizable Name of the passkey" },
              createdAt: {
                type: "string",
                description: "When this passkey was created. ISO-Date string",
              },
              lastUsedAt: {
                type: "string",
                description: "When this passkey was last used. ISO-Date string",
              },
            },
            required: ["message", "passkeyId"],
          },
          example: {
            passkeys: [
              {
                id: "passkey-id",
                deviceName: "My Device",
                createdAt: "2026-01-01T01:01:01.000Z",
                lastUsedAt: "2026-01-01T01:01:01.000Z",
              },
            ],
          },
        },
      },
    },
    "401": {
      description: "Unauthorized",
      content: {
        "application/json": {
          schema: { $ref: "#/components/schemas/Error" },
          example: { error: "User must be logged in to view their passkeys" },
        },
      },
    },
    "403": {
      description: "Forbidden",
      content: {
        "application/json": {
          schema: { $ref: "#/components/schemas/Error" },
          example: { error: "User is forbidden to access their passkeys" },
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

registerOpenAPIRoute("/auth/passkeys", "POST", {
  summary: "Add additional WebAuthn passkey to user account",
  description: "Allows authenticated users to add additional WebAuthn keys to their accounts",
  tags: ["Authentication"],
  requestBody: {
    description: "WebAuthn passkey data",
    content: {
      "application/json": {
        schema: {
          type: "object",
          properties: {
            passkey: {
              type: "object",
              description: "WebAuthn passkey data",
              properties: {
                id: { type: "string", description: "Credential ID from WebAuthn" },
                attestationObject: {
                  type: "string",
                  description:
                    "Base64 encoded WebAuthn attestation object (contains the public key)",
                },
                clientDataJSON: {
                  type: "string",
                  description: "Base64 encoded WebAuthn client data JSON",
                },
                deviceName: {
                  type: "string",
                  description: "Device name for identification",
                  example: "iPhone 15",
                },
              },
              required: ["id", "attestationObject", "clientDataJSON"],
            },
          },
          required: ["passkey"],
        },
      },
    },
  },
  responses: {
    "200": {
      description: "WebAuthn passkey added successfully",
      content: {
        "application/json": {
          schema: {
            type: "object",
            properties: {
              message: { type: "string", description: "Success message" },
              passkeyId: { type: "string", description: "ID of the added passkey" },
            },
            required: ["message", "passkeyId"],
          },
          example: {
            message: "WebAuthn passkey added successfully",
            passkeyId: "credential_id_123",
          },
        },
      },
    },
    "400": {
      description: "Invalid input data or user account not confirmed",
      content: {
        "application/json": {
          schema: { $ref: "#/components/schemas/Error" },
          example: { error: "User account must be confirmed before adding additional passkeys" },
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

export const GET: RequestHandler = async ({ locals }) => {
  const log = logger.setContext("API");

  try {
    if (!locals.user) {
      throw new AuthenticationError();
    }
    checkPermission(locals, locals.user.tenantId, false, false);

    const passkeys = await WebAuthnService.getUserPasskeys(locals.user.id);

    const redactedPasskeys: RedactedPasskey[] = passkeys.map((it) => ({
      id: it.id,
      deviceName: it.deviceName,
      createdAt: it.createdAt ? it.createdAt.toISOString() : null,
      lastUsedAt: it.lastUsedAt ? it.lastUsedAt.toISOString() : null,
    }));

    log.debug("Returning user passkeys", {
      userId: locals.user.id,
      passkeys: redactedPasskeys,
    });

    return Response.json(
      {
        passkeys: redactedPasskeys,
      },
      { status: 200 },
    );
  } catch (error) {
    log.error("Getting passkey error:", JSON.stringify(error || "?"));

    if (error instanceof BackendError) {
      return error.toJson();
    }

    return Response.json({ error: "Internal server error" }, { status: 500 });
  }
};

export const POST: RequestHandler = async ({ request, locals, cookies, url }) => {
  const log = logger.setContext("API");

  try {
    const body = await request.json();

    if (!locals.user) {
      throw new AuthenticationError();
    }
    checkPermission(locals, locals.user.tenantId, false, false);

    const challenge = cookies.get("webauthn-challenge");
    if (!challenge) {
      throw new ValidationError("Missing registration challenge");
    }

    // Validate required fields. The public key is NOT sent by the client: it is extracted from
    // the attestation object during verifyRegistration below. The client must therefore provide
    // the raw WebAuthn registration response (attestationObject + clientDataJSON).
    if (!body.passkey) {
      throw new ValidationError("passkey is required");
    } else if (
      !body.passkey.id ||
      !body.passkey.attestationObject ||
      !body.passkey.clientDataJSON
    ) {
      throw new ValidationError("Passkey must include id, attestationObject and clientDataJSON");
    }

    log.debug("Adding additional passkey to user", {
      userId: locals.user.id,
      passkeyId: body.passkey.id,
      deviceName: body.passkey.deviceName,
    });

    const verified = await WebAuthnService.verifyRegistration(
      body.passkey.id,
      body.passkey.attestationObject,
      body.passkey.clientDataJSON,
      challenge,
      url,
    );

    // Add the passkey using the UserService
    await UserService.addAdditionalPasskey(locals.user.id, {
      id: verified.credentialID,
      userId: locals.user.id,
      publicKey: verified.credentialPublicKey,
      counter: verified.counter,
      deviceName: body.passkey.deviceName || "Unknown Device",
    });

    log.debug("Additional passkey added successfully", {
      userId: locals.user.id,
      passkeyId: body.passkey.id,
    });

    return Response.json(
      {
        message: "WebAuthn passkey added successfully",
        passkeyId: body.passkey.id,
      },
      { status: 200 },
    );
  } catch (error) {
    log.error("Add passkey error:", JSON.stringify(error || "?"));

    // Handle unique constraint violation (passkey already exists)
    if (error instanceof Error && error.message.includes("unique constraint")) {
      return Response.json({ error: "This passkey is already registered" }, { status: 409 });
    }

    if (error instanceof BackendError) {
      return error.toJson();
    }

    return Response.json({ error: "Internal server error" }, { status: 500 });
  }
};
