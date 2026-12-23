import { type RequestEvent } from "@sveltejs/kit";
import { UserService } from "#lib/server/services/user-service.ts";
import { WebAuthnService } from "#lib/server/auth/webauthn-service.ts";
import { StaffCryptoService } from "#lib/server/services/staff-crypto.service.ts";
import {
  NotFoundError,
  ValidationError,
  AuthorizationError,
  BackendError,
  InternalError,
  logError,
} from "#lib/server/utils/errors.ts";
import { registerOpenAPIRoute } from "#lib/server/openapi.ts";
import logger from "#lib/logger/index.ts";
import { getTenantDb } from "#lib/server/db/index.ts";
import { clientTunnelStaffKeyShare } from "#lib/server/db/tenant-schema.ts";
import { and, eq } from "drizzle-orm";

// Register OpenAPI documentation for DELETE
registerOpenAPIRoute("/auth/passkeys/{passkeyId}", "PUT", {
  summary: "Update WebAuthn passkey",
  description:
    "Allows authenticated users to change the deviceName of one of their WebAuthn passkeys.",
  tags: ["Authentication"],
  parameters: [
    {
      name: "passkeyId",
      in: "path",
      required: true,
      schema: { type: "string" },
      description: "The ID of the passkey",
    },
  ],
  requestBody: {
    content: {
      "application/json": {
        schema: {
          type: "object",
          properties: {
            deviceName: {
              type: "string",
              description: "New recognizable name for the passkey",
            },
          },
          required: ["deviceName"],
        },
      },
    },
  },
  responses: {
    "200": {
      description: "Passkey updated successfully",
      content: {
        "application/json": {
          schema: {
            type: "object",
            properties: {
              deviceName: { type: "string", description: "New name" },
            },
            required: ["deviceName"],
          },
          example: {
            deviceName: "My new name",
          },
        },
      },
    },
    "400": {
      description: "Cannot update passkey",
      content: {
        "application/json": {
          schema: { $ref: "#/components/schemas/Error" },
          example: { error: "Cannot update passkey" },
        },
      },
    },
    "401": {
      description: "Authentication required",
      content: {
        "application/json": {
          schema: { $ref: "#/components/schemas/Error" },
          example: { error: "Authentication required" },
        },
      },
    },
    "403": {
      description: "Not authorized to update this passkey",
      content: {
        "application/json": {
          schema: { $ref: "#/components/schemas/Error" },
          example: { error: "You can only update your own passkeys" },
        },
      },
    },
    "404": {
      description: "Passkey not found",
      content: {
        "application/json": {
          schema: { $ref: "#/components/schemas/Error" },
          example: { error: "Passkey not found" },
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

registerOpenAPIRoute("/auth/passkeys/{passkeyId}", "DELETE", {
  summary: "Delete a WebAuthn passkey from user account",
  description:
    "Allows authenticated users to delete one of their WebAuthn passkeys. Users cannot delete the passkey they are currently using for authentication.",
  tags: ["Authentication"],
  parameters: [
    {
      name: "passkeyId",
      in: "path",
      required: true,
      schema: { type: "string" },
      description: "The ID of the passkey to delete",
    },
  ],
  responses: {
    "200": {
      description: "Passkey deleted successfully",
      content: {
        "application/json": {
          schema: {
            type: "object",
            properties: {
              message: { type: "string", description: "Success message" },
              deletedPasskeyId: { type: "string", description: "ID of the deleted passkey" },
            },
            required: ["message", "deletedPasskeyId"],
          },
          example: {
            message: "Passkey deleted successfully",
            deletedPasskeyId: "credential_id_123",
          },
        },
      },
    },
    "400": {
      description: "Cannot delete the currently active passkey",
      content: {
        "application/json": {
          schema: { $ref: "#/components/schemas/Error" },
          example: { error: "Cannot delete the passkey you are currently using" },
        },
      },
    },
    "401": {
      description: "Authentication required",
      content: {
        "application/json": {
          schema: { $ref: "#/components/schemas/Error" },
          example: { error: "Authentication required" },
        },
      },
    },
    "403": {
      description: "Not authorized to delete this passkey",
      content: {
        "application/json": {
          schema: { $ref: "#/components/schemas/Error" },
          example: { error: "You can only delete your own passkeys" },
        },
      },
    },
    "404": {
      description: "Passkey not found",
      content: {
        "application/json": {
          schema: { $ref: "#/components/schemas/Error" },
          example: { error: "Passkey not found" },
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

export async function PUT({ params, request, locals }: RequestEvent) {
  const log = logger.setContext("API.PutPasskey");
  const { passkeyId } = params;

  try {
    // Check authentication
    if (!locals.user) {
      throw new AuthorizationError("Authentication required");
    }

    if (!passkeyId) {
      throw new ValidationError("Passkey ID is required");
    }

    const userId = locals.user.id;

    log.debug("Attempting to update passkey", {
      passkeyId,
      userId,
    });

    // Get all passkeys for the user
    const userPasskeys = await WebAuthnService.getUserPasskeys(userId);

    // Check if passkey exists and belongs to the user
    const passkeyToRename = userPasskeys.find((p) => p.id === passkeyId);

    if (!passkeyToRename) {
      throw new NotFoundError("Passkey not found or does not belong to you");
    }

    const body = await request.json();
    if (!body.deviceName) {
      throw new ValidationError("deviceName is required");
    }

    // Update the passkey
    const updatedPasskey = await UserService.updatePasskey(passkeyId, {
      deviceName: body.deviceName,
    });

    if (!updatedPasskey) {
      throw new NotFoundError("Failed to update passkey");
    }

    log.info("Passkey updated successfully", {
      passkeyId,
      userId,
    });

    return Response.json({
      deviceName: updatedPasskey.deviceName,
    });
  } catch (error) {
    logError(log)("Failed to update passkey", error, locals.user?.id, params.passkeyId);

    if (error instanceof BackendError) {
      return error.toJson();
    }

    return new InternalError().toJson();
  }
}

export async function DELETE({ params, locals, request }: RequestEvent) {
  const log = logger.setContext("API.DeletePasskey");
  const { passkeyId } = params;

  try {
    // Check authentication
    if (!locals.user) {
      throw new AuthorizationError("Authentication required");
    }

    if (!passkeyId) {
      throw new ValidationError("Passkey ID is required");
    }

    const body = await request.json();
    const tenantId = body.tenantId;
    if (!tenantId) {
      throw new ValidationError("tenantId is required");
    }

    const userId = locals.user.id;
    log.debug("Attempting to delete passkey", {
      passkeyId,
      tenantId: body.tenantId,
      userId,
    });

    // Get all passkeys for the user
    const userPasskeys = await WebAuthnService.getUserPasskeys(userId);

    // Check if passkey exists and belongs to the user
    const passkeyToDelete = userPasskeys.find((p) => p.id === passkeyId);

    if (!passkeyToDelete) {
      throw new NotFoundError("Passkey not found or does not belong to you");
    }

    // Check if this is the last passkey
    if (userPasskeys.length === 1) {
      throw new ValidationError("Cannot delete your last passkey");
    }

    // Check if this is the passkey being used for the current session
    // We need to get the session to check the passkeyId
    const sessionPayload = locals.user;
    if (sessionPayload?.passkeyId === passkeyId) {
      throw new ValidationError("Cannot delete the passkey you are currently using");
    }

    // Delete the passkey from the central database
    const deletedPasskey = await UserService.deletePasskey(passkeyId);

    if (!deletedPasskey) {
      throw new NotFoundError("Failed to delete passkey");
    }

    // Delete tenant-specific data (client tunnel key shares)
    const tenantDb = await getTenantDb(tenantId);
    const keyShareDeletionResult = await tenantDb
      .delete(clientTunnelStaffKeyShare)
      .where(
        and(
          eq(clientTunnelStaffKeyShare.userId, userId),
          eq(clientTunnelStaffKeyShare.passkeyId, passkeyId),
        ),
      );

    if (!keyShareDeletionResult) {
      throw new NotFoundError("Failed to delete passkey key shares");
    }

    log.info("Passkey deleted successfully", {
      passkeyId,
      userId,
    });

    // If user has a tenant (STAFF or TENANT_ADMIN), also delete associated crypto data (CASCADE)
    if (locals.user.tenantId) {
      const tenantId = locals.user.tenantId;

      try {
        const staffCryptoService = new StaffCryptoService();
        const deleted = await staffCryptoService.deleteStaffCryptoForPasskey(
          tenantId,
          userId,
          passkeyId,
        );

        log.info("Staff crypto data cascaded deletion completed", {
          userId,
          tenantId,
          deleted,
        });
      } catch (error) {
        // Log but don't fail the request - the passkey is already deleted
        log.warn("Failed to delete staff crypto data for passkey (cascade)", {
          passkeyId,
          userId,
          tenantId,
          error: String(error),
        });
      }
    }

    return Response.json({
      message: "Passkey deleted successfully",
      deletedPasskeyId: passkeyId,
    });
  } catch (error) {
    logError(log)("Failed to delete passkey", error, locals.user?.id, params.passkeyId);

    if (error instanceof BackendError) {
      return error.toJson();
    }

    return new InternalError().toJson();
  }
}
