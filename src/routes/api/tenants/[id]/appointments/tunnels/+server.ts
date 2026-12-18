/**
 * API Route: Get Client Tunnels
 *
 * Returns all client appointment tunnels for a tenant.
 * Used by staff to see all client tunnels that exist in the system.
 * Requires the requesting user to be authenticated and belong to the tenant.
 */

import type { RequestHandler } from "@sveltejs/kit";
import { json } from "@sveltejs/kit";
import { logger } from "#lib/logger/index.ts";
import {
  BackendError,
  InternalError,
  logError,
  ValidationError,
} from "#lib/server/utils/errors.ts";
import { checkPermission } from "#lib/server/utils/permissions.ts";
import { AppointmentService } from "#lib/server/services/appointment-service.ts";
import { registerOpenAPIRoute } from "#lib/server/openapi.ts";

// Register OpenAPI documentation for GET
registerOpenAPIRoute("/tenants/{id}/appointments/tunnels", "GET", {
  summary: "Get client tunnels",
  description:
    "Returns all active client appointment tunnels for a tenant. Used by staff to see all client tunnels that exist in the system. Requires authentication and tenant membership.",
  tags: ["Appointments", "Tunnels"],
  parameters: [
    {
      name: "id",
      in: "path",
      required: true,
      schema: { type: "string", format: "uuid" },
      description: "Tenant ID",
    },
  ],
  responses: {
    "200": {
      description: "Client tunnels retrieved successfully",
      content: {
        "application/json": {
          schema: {
            type: "object",
            properties: {
              tunnels: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    id: { type: "string", format: "uuid", description: "Tunnel ID" },
                    emailHash: { type: "string", description: "SHA-256 hash of client email" },
                    clientPublicKey: {
                      type: "string",
                      description: "Client's ML-KEM-768 public key",
                    },
                    currentStaffEncryptedTunnelKey: {
                      type: "string",
                      description:
                        "Tunnel key encrypted for the currently authenticated staff user",
                    },
                    createdAt: {
                      type: "string",
                      format: "date-time",
                      description: "Creation timestamp",
                    },
                    updatedAt: {
                      type: "string",
                      format: "date-time",
                      description: "Last update timestamp",
                    },
                  },
                  required: ["id", "emailHash", "clientPublicKey"],
                },
              },
            },
            required: ["tunnels"],
          },
        },
      },
    },
    "400": {
      description: "Invalid input data",
      content: {
        "application/json": {
          schema: { $ref: "#/components/schemas/Error" },
        },
      },
    },
    "401": {
      description: "Authentication required",
      content: {
        "application/json": {
          schema: { $ref: "#/components/schemas/Error" },
        },
      },
    },
    "403": {
      description: "Insufficient permissions",
      content: {
        "application/json": {
          schema: { $ref: "#/components/schemas/Error" },
        },
      },
    },
    "500": {
      description: "Internal server error",
      content: {
        "application/json": {
          schema: { $ref: "#/components/schemas/Error" },
        },
      },
    },
  },
});

export const GET: RequestHandler = async ({ params, locals }) => {
  const log = logger.setContext("API.ClientTunnels");
  const tenantId = params.id;

  if (!tenantId) {
    throw new ValidationError("Tenant ID is required");
  }

  checkPermission(locals, tenantId, false);

  const requesterUserId = locals.user?.id;

  try {
    log.debug("Fetching client tunnels", { tenantId, requesterId: requesterUserId });

    const appointmentService = await AppointmentService.forTenant(tenantId);
    const tunnels = await appointmentService.getClientTunnels(
      requesterUserId,
      locals.user?.passkeyId,
    );

    log.debug("Client tunnels retrieved successfully", {
      tenantId,
      requesterId: requesterUserId,
      tunnelCount: tunnels.length,
    });

    return json({ tunnels });
  } catch (error) {
    logError(log)("Error fetching client tunnels", error, requesterUserId, tenantId);

    if (error instanceof BackendError) {
      return error.toJson();
    }

    return new InternalError().toJson();
  }
};
