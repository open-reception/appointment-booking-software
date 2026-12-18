import { json } from "@sveltejs/kit";
import { ChannelService } from "#lib/server/services/channel-service.ts";
import {
  ValidationError,
  NotFoundError,
  BackendError,
  InternalError,
  logError,
  ConflictError,
} from "#lib/server/utils/errors.ts";
import type { RequestHandler } from "@sveltejs/kit";
import { registerOpenAPIRoute } from "#lib/server/openapi.ts";
import logger from "#lib/logger/index.ts";
import { checkPermission } from "#lib/server/utils/permissions.ts";
import { ERRORS } from "#lib/errors.ts";
import { AppointmentService } from "#lib/server/services/appointment-service.ts";

// Register OpenAPI documentation for GET
registerOpenAPIRoute("/tenants/{id}/channels/{channelId}", "GET", {
  summary: "Get channel details",
  description:
    "Retrieves detailed information about a specific channel including agents and slot templates. Only global admins and tenant admins can view channel details.",
  tags: ["Channels"],
  parameters: [
    {
      name: "id",
      in: "path",
      required: true,
      schema: { type: "string", format: "uuid" },
      description: "Tenant ID",
    },
    {
      name: "channelId",
      in: "path",
      required: true,
      schema: { type: "string", format: "uuid" },
      description: "Channel ID",
    },
  ],
  responses: {
    "200": {
      description: "Channel details retrieved successfully",
      content: {
        "application/json": {
          schema: {
            type: "object",
            properties: {
              channel: {
                type: "object",
                properties: {
                  id: { type: "string", format: "uuid", description: "Channel ID" },
                  names: { type: "object", description: "Localized Channel names" },
                  color: { type: "string", description: "Channel color" },
                  descriptions: {
                    type: "object",
                    description: "Localized Channel descriptions",
                  },
                  isPublic: { type: "boolean", description: "Public visibility" },
                  requiresConfirmation: { type: "boolean", description: "Requires confirmation" },
                  agents: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        id: { type: "string", format: "uuid" },
                        name: { type: "string" },
                        descriptions: { type: "object" },
                        image: { type: "string" },
                      },
                    },
                  },
                  slotTemplates: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        id: { type: "string", format: "uuid" },
                        weekdays: { type: "number" },
                        from: { type: "string" },
                        to: { type: "string" },
                        duration: { type: "number" },
                      },
                    },
                  },
                  deadlines: {
                    type: "object",
                    properties: {
                      bookMinAhead: {
                        type: "object",
                        properties: {
                          type: { type: "string", enum: ["duration"] },
                          value: { type: "number" },
                          unit: {
                            type: "string",
                            enum: ["minutes", "hours", "days", "weeks", "months"],
                          },
                        },
                        required: ["type", "value", "unit"],
                      },
                      bookMaxAhead: {
                        type: "object",
                        properties: {
                          type: { type: "string", enum: ["duration"] },
                          value: { type: "number" },
                          unit: {
                            type: "string",
                            enum: ["minutes", "hours", "days", "weeks", "months"],
                          },
                        },
                        required: ["type", "value", "unit"],
                      },
                    },
                  },
                },
                required: ["id", "names", "agents", "slotTemplates"],
              },
            },
            required: ["channel"],
          },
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
    "404": {
      description: "Channel or tenant not found",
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

// Register OpenAPI documentation for PUT
registerOpenAPIRoute("/tenants/{id}/channels/{channelId}", "PUT", {
  summary: "Update a channel",
  description:
    "Updates an existing channel for a specific tenant. Only global admins and tenant admins can update channels.",
  tags: ["Channels"],
  parameters: [
    {
      name: "id",
      in: "path",
      required: true,
      schema: { type: "string", format: "uuid" },
      description: "Tenant ID",
    },
    {
      name: "channelId",
      in: "path",
      required: true,
      schema: { type: "string", format: "uuid" },
      description: "Channel ID",
    },
  ],
  requestBody: {
    description: "Channel update data",
    content: {
      "application/json": {
        schema: {
          type: "object",
          properties: {
            names: {
              type: "object",
              additionalProperties: true,
              description: "Localized channel names. Keys are locale codes.",
              example: { en: "Support", de: "Unterstützung" },
            },
            color: {
              type: "string",
              description: "Channel color",
              example: "#00FF00",
            },
            descriptions: {
              type: "object",
              additionalProperties: true,
              description: "Localized channel descriptions. Keys are locale codes.",
              example: { en: "Some description", de: "Eine Beschreibung" },
            },
            isPublic: {
              type: "boolean",
              description: "Whether the channel is publicly visible",
              example: false,
            },
            requiresConfirmation: {
              type: "boolean",
              description: "Whether appointments require confirmation",
              example: true,
            },
            agentIds: {
              type: "array",
              items: { type: "string", format: "uuid" },
              description: "IDs of agents to assign to this channel",
              example: ["01234567-89ab-cdef-0123-456789abcdef"],
            },
            staffIds: {
              type: "array",
              items: { type: "string", format: "uuid" },
              description: "IDs of staff members to assign to this channel",
              example: ["12345678-90ab-cdef-0123-456789abcdef"],
            },
            slotTemplates: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  id: {
                    type: "string",
                    format: "uuid",
                    description: "Template ID (for existing templates)",
                  },
                  name: {
                    type: "string",
                    minLength: 1,
                    maxLength: 100,
                    description: "Template name",
                  },
                  weekdays: { type: "number", description: "Weekdays bitmask" },
                  from: { type: "string", description: "Start time (HH:MM)" },
                  to: { type: "string", description: "End time (HH:MM)" },
                  duration: { type: "number", description: "Slot duration in minutes" },
                },
                required: ["from", "to", "duration"],
              },
              description: "Slot templates for the channel",
            },
            deadlines: {
              type: "object",
              properties: {
                bookMinAhead: {
                  type: "object",
                  properties: {
                    type: { type: "string", enum: ["duration"] },
                    value: { type: "number" },
                    unit: { type: "string", enum: ["minutes", "hours", "days", "weeks", "months"] },
                  },
                  required: ["type", "value", "unit"],
                },
                bookMaxAhead: {
                  type: "object",
                  properties: {
                    type: { type: "string", enum: ["duration"] },
                    value: { type: "number" },
                    unit: { type: "string", enum: ["minutes", "hours", "days", "weeks", "months"] },
                  },
                  required: ["type", "value", "unit"],
                },
              },
            },
          },
        },
      },
    },
  },
  responses: {
    "200": {
      description: "Channel updated successfully",
      content: {
        "application/json": {
          schema: {
            type: "object",
            properties: {
              message: { type: "string", description: "Success message" },
              channel: {
                type: "object",
                properties: {
                  id: { type: "string", format: "uuid", description: "Channel ID" },
                  names: { type: "object", description: "Localized Channel names" },
                  color: { type: "string", description: "Channel color" },
                  descriptions: {
                    type: "object",
                    description: "Localized Channel descriptions",
                  },
                  isPublic: { type: "boolean", description: "Public visibility" },
                  requiresConfirmation: { type: "boolean", description: "Requires confirmation" },
                  agents: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        id: { type: "string", format: "uuid" },
                        name: { type: "string" },
                        descriptions: { type: "object" },
                        image: { type: "string" },
                      },
                    },
                  },
                  slotTemplates: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        id: { type: "string", format: "uuid" },
                        weekdays: { type: "number" },
                        from: { type: "string" },
                        to: { type: "string" },
                        duration: { type: "number" },
                      },
                    },
                  },
                  deadlines: {
                    type: "object",
                    properties: {
                      bookMinAhead: {
                        type: "object",
                        properties: {
                          type: { type: "string", enum: ["duration"] },
                          value: { type: "number" },
                          unit: {
                            type: "string",
                            enum: ["minutes", "hours", "days", "weeks", "months"],
                          },
                        },
                        required: ["type", "value", "unit"],
                      },
                      bookMaxAhead: {
                        type: "object",
                        properties: {
                          type: { type: "string", enum: ["duration"] },
                          value: { type: "number" },
                          unit: {
                            type: "string",
                            enum: ["minutes", "hours", "days", "weeks", "months"],
                          },
                        },
                        required: ["type", "value", "unit"],
                      },
                    },
                  },
                },
                required: ["id", "names", "agents", "slotTemplates"],
              },
            },
            required: ["message", "channel"],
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
    "404": {
      description: "Channel or tenant not found",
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

// Register OpenAPI documentation for DELETE
registerOpenAPIRoute("/tenants/{id}/channels/{channelId}", "DELETE", {
  summary: "Delete a channel",
  description:
    "Deletes an existing channel from a specific tenant. Only global admins and tenant admins can delete channels. This will also remove all agent assignments and slot templates that are not used by other channels.",
  tags: ["Channels"],
  parameters: [
    {
      name: "id",
      in: "path",
      required: true,
      schema: { type: "string", format: "uuid" },
      description: "Tenant ID",
    },
    {
      name: "channelId",
      in: "path",
      required: true,
      schema: { type: "string", format: "uuid" },
      description: "Channel ID",
    },
  ],
  responses: {
    "200": {
      description: "Channel deleted successfully",
      content: {
        "application/json": {
          schema: {
            type: "object",
            properties: {
              message: { type: "string", description: "Success message" },
            },
            required: ["message"],
          },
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
    "404": {
      description: "Channel or tenant not found",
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
  const log = logger.setContext("API");

  try {
    const tenantId = params.id;
    const channelId = params.channelId;

    if (!tenantId || !channelId) {
      throw new ValidationError("Missing tenant or channel ID");
    }

    checkPermission(locals, tenantId, true);

    log.debug("Getting channel details", {
      tenantId,
      channelId,
      requestedBy: locals.user?.id,
    });

    const channelService = await ChannelService.forTenant(tenantId);
    const channel = await channelService.getChannelById(channelId);

    if (!channel) {
      throw new NotFoundError(ERRORS.CHANNELS.NOT_FOUND);
    }

    log.debug("Channel details retrieved successfully", {
      tenantId,
      channelId,
      requestedBy: locals.user?.id,
    });

    return json({
      channel,
    });
  } catch (error) {
    logError(log)("Error getting channel details", error, locals.user?.id, params.id);

    if (error instanceof BackendError) {
      return error.toJson();
    }
    return new InternalError().toJson();
  }
};

export const PUT: RequestHandler = async ({ params, request, locals }) => {
  const log = logger.setContext("API");

  try {
    const tenantId = params.id;
    const channelId = params.channelId;

    if (!tenantId || !channelId) {
      throw new ValidationError("Missing tenant or channel ID");
    }

    checkPermission(locals, tenantId, true);

    const body = await request.json();

    log.debug("Updating channel", {
      tenantId,
      channelId,
      requestedBy: locals.user?.id,
      updateFields: Object.keys(body),
    });

    const channelService = await ChannelService.forTenant(tenantId);
    const updatedChannel = await channelService.updateChannel(channelId, body);

    log.debug("Channel updated successfully", {
      tenantId,
      channelId,
      requestedBy: locals.user?.id,
    });

    return json({
      message: "Channel updated successfully",
      channel: updatedChannel,
    });
  } catch (error) {
    logError(log)("Error updating channel", error, locals.user?.id, params.id);

    if (error instanceof BackendError) {
      return error.toJson();
    }

    return new InternalError().toJson();
  }
};

export const DELETE: RequestHandler = async ({ params, locals }) => {
  const log = logger.setContext("API");

  try {
    const tenantId = params.id;
    const channelId = params.channelId;

    if (!tenantId || !channelId) {
      throw new ValidationError("Missing tenant or channel ID");
    }

    checkPermission(locals, tenantId, true);

    const appointmentService = await AppointmentService.forTenant(tenantId);
    const openAppointments = await appointmentService.getAppointmentsForChannel(
      channelId,
      new Date(),
    );
    if (openAppointments.length > 0) {
      throw new ConflictError(ERRORS.CHANNELS.OPEN_APPOINTMENTS_CONFLICT);
    }

    log.debug("Deleting channel", {
      tenantId,
      channelId,
      requestedBy: locals.user?.id,
    });

    const channelService = await ChannelService.forTenant(tenantId);
    const deleted = await channelService.deleteChannel(channelId);

    if (!deleted) {
      throw new NotFoundError(ERRORS.CHANNELS.NOT_FOUND);
    }

    log.debug("Channel deleted successfully", {
      tenantId,
      channelId,
      requestedBy: locals.user?.id,
    });

    return json({
      message: "Channel deleted successfully",
    });
  } catch (error) {
    logError(log)("Error deleting channel", error, locals.user?.id, params.id);

    if (error instanceof BackendError) {
      return error.toJson();
    }

    return new InternalError().toJson();
  }
};
