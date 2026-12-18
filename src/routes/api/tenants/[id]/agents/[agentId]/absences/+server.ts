import { json } from "@sveltejs/kit";
import { AgentService } from "#lib/server/services/agent-service.ts";
import {
  ValidationError,
  logError,
  BackendError,
  InternalError,
} from "#lib/server/utils/errors.ts";
import type { RequestHandler } from "@sveltejs/kit";
import { registerOpenAPIRoute } from "#lib/server/openapi.ts";
import logger from "#lib/logger/index.ts";
import { checkPermission } from "#lib/server/utils/permissions.ts";

// Register OpenAPI documentation for POST
registerOpenAPIRoute("/tenants/{id}/agents/{agentId}/absences", "POST", {
  summary: "Create agent absence",
  description:
    "Creates a new absence period for an agent. Global admins, tenant admins, and staff can create absences.",
  tags: ["Agent Absences"],
  parameters: [
    {
      name: "id",
      in: "path",
      required: true,
      schema: { type: "string", format: "uuid" },
      description: "Tenant ID",
    },
    {
      name: "agentId",
      in: "path",
      required: true,
      schema: { type: "string", format: "uuid" },
      description: "Agent ID",
    },
  ],
  requestBody: {
    description: "Absence creation data",
    content: {
      "application/json": {
        schema: {
          type: "object",
          properties: {
            type: {
              type: "string",
              enum: ["ONE_TIME", "RECURRING"],
              description: "Type of absence",
              example: "ONE_TIME",
            },
            startDate: {
              type: "string",
              format: "date-time",
              description: "Start date and time of absence",
              example: "2024-01-15T00:00:00.000Z",
            },
            endDate: {
              type: "string",
              format: "date-time",
              description: "End date and time of absence",
              example: "2024-01-17T23:59:59.999Z",
            },
            absenceType: {
              type: "string",
              maxLength: 100,
              description: "Type of absence (free text)",
              example: "Urlaub",
            },
            description: {
              type: "string",
              description: "Optional description of the absence",
              example: "Jahresurlaub",
            },
            weekdays: {
              type: "integer",
              description:
                "Bitmask representing weekdays for recurring absences (0 = Sunday, 1 = Monday, ..., 6 = Saturday). Only applicable for RECURRING absences.",
              example: 62,
            },
            from: {
              type: "string",
              format: "time",
              description: "Start time for RECURRING absences",
              example: "09:00:00",
            },
            to: {
              type: "string",
              format: "time",
              description: "End time for RECURRING absences",
              example: "17:00:00",
            },
          },
          required: ["type", "startDate", "endDate", "absenceType"],
        },
      },
    },
  },
  responses: {
    "201": {
      description: "Absence created successfully",
      content: {
        "application/json": {
          schema: {
            type: "object",
            properties: {
              message: { type: "string", description: "Success message" },
              absence: {
                type: "object",
                properties: {
                  id: { type: "string", format: "uuid", description: "Absence ID" },
                  type: {
                    type: "string",
                    enum: ["ONE_TIME", "RECURRING"],
                    description: "Type of absence",
                  },
                  agentId: { type: "string", format: "uuid", description: "Agent ID" },
                  startDate: { type: "string", format: "date-time", description: "Start date" },
                  endDate: { type: "string", format: "date-time", description: "End date" },
                  absenceType: { type: "string", description: "Type of absence" },
                  description: { type: "string", description: "Description" },
                  weekdays: {
                    type: "integer",
                    description:
                      "Bitmask representing weekdays for recurring absences (0 = Sunday, 1 = Monday, ..., 6 = Saturday). Only applicable for RECURRING absences.",
                  },
                  from: {
                    type: "string",
                    format: "time",
                    description: "Start time for RECURRING absences",
                  },
                  to: {
                    type: "string",
                    format: "time",
                    description: "End time for RECURRING absences",
                  },
                },
                required: ["id", "type", "agentId", "startDate", "endDate", "absenceType"],
              },
            },
            required: ["message", "absence"],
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
      description: "Agent or tenant not found",
      content: {
        "application/json": {
          schema: { $ref: "#/components/schemas/Error" },
        },
      },
    },
    "409": {
      description: "Absence period overlaps with existing absence",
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

// Register OpenAPI documentation for GET
registerOpenAPIRoute("/tenants/{id}/agents/{agentId}/absences", "GET", {
  summary: "Get agent absences",
  description:
    "Retrieves all absences for a specific agent. Global admins, tenant admins, and staff can view absences.",
  tags: ["Agent Absences"],
  parameters: [
    {
      name: "id",
      in: "path",
      required: true,
      schema: { type: "string", format: "uuid" },
      description: "Tenant ID",
    },
    {
      name: "agentId",
      in: "path",
      required: true,
      schema: { type: "string", format: "uuid" },
      description: "Agent ID",
    },
    {
      name: "startDate",
      in: "query",
      required: false,
      schema: { type: "string", format: "date-time" },
      description: "Filter absences starting from this date",
    },
    {
      name: "endDate",
      in: "query",
      required: false,
      schema: { type: "string", format: "date-time" },
      description: "Filter absences ending before this date",
    },
  ],
  responses: {
    "200": {
      description: "Agent absences retrieved successfully",
      content: {
        "application/json": {
          schema: {
            type: "object",
            properties: {
              absences: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    id: { type: "string", format: "uuid", description: "Absence ID" },
                    type: {
                      type: "string",
                      enum: ["ONE_TIME", "RECURRING"],
                      description: "Type of absence",
                    },
                    agentId: { type: "string", format: "uuid", description: "Agent ID" },
                    startDate: { type: "string", format: "date-time", description: "Start date" },
                    endDate: { type: "string", format: "date-time", description: "End date" },
                    absenceType: { type: "string", description: "Type of absence" },
                    description: { type: "string", description: "Description" },
                    weekdays: {
                      type: "integer",
                      description:
                        "Bitmask representing weekdays for recurring absences (0 = Sunday, 1 = Monday, ..., 6 = Saturday). Only applicable for RECURRING absences.",
                    },
                    from: {
                      type: "string",
                      format: "time",
                      description: "Start time for RECURRING absences",
                    },
                    to: {
                      type: "string",
                      format: "time",
                      description: "End time for RECURRING absences",
                    },
                  },
                  required: ["id", "type", "agentId", "startDate", "endDate", "absenceType"],
                },
              },
            },
            required: ["absences"],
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
      description: "Agent or tenant not found",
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

export const POST: RequestHandler = async ({ params, request, locals }) => {
  const log = logger.setContext("API");

  try {
    const tenantId = params.id;
    const agentId = params.agentId;

    if (!tenantId || !agentId) {
      throw new ValidationError("Missing tenant or agent ID");
    }

    checkPermission(locals, tenantId);

    const body = await request.json();

    // Add agentId to the request body
    const absenceRequest = {
      ...body,
      agentId,
    };

    log.debug("Creating agent absence", {
      tenantId,
      agentId,
      requestedBy: locals.user?.id,
      absenceType: body.absenceType,
      startDate: body.startDate,
      endDate: body.endDate,
      type: body.type,
      weekdays: body.weekdays,
      from: body.from,
      to: body.to,
    });

    const agentService = await AgentService.forTenant(tenantId);
    const newAbsence = await agentService.createAbsence(absenceRequest);

    log.debug("Agent absence created successfully", {
      tenantId,
      agentId,
      absenceId: newAbsence.id,
      requestedBy: locals.user?.id,
    });

    return json(
      {
        message: "Absence created successfully",
        absence: newAbsence,
      },
      { status: 201 },
    );
  } catch (error) {
    logError(log)("Creating agent absence failed", error, locals.user?.id, params.id);

    if (error instanceof BackendError) {
      return error.toJson();
    }

    return new InternalError().toJson();
  }
};

export const GET: RequestHandler = async ({ params, locals, url }) => {
  const log = logger.setContext("API");

  try {
    const tenantId = params.id;
    const agentId = params.agentId;

    if (!tenantId || !agentId) {
      throw new ValidationError("Missing tenant or agent ID");
    }

    checkPermission(locals, tenantId);

    // Get optional query parameters for date filtering
    const startDate = url.searchParams.get("startDate");
    const endDate = url.searchParams.get("endDate");

    log.debug("Getting agent absences", {
      tenantId,
      agentId,
      requestedBy: locals.user?.id,
      startDate,
      endDate,
    });

    const agentService = await AgentService.forTenant(tenantId);
    const absences = await agentService.getAgentAbsences(
      agentId,
      startDate || undefined,
      endDate || undefined,
    );

    log.debug("Agent absences retrieved successfully", {
      tenantId,
      agentId,
      count: absences.length,
      requestedBy: locals.user?.id,
    });

    return json({
      absences,
    });
  } catch (error) {
    logError(log)("Getting agent absences failed", error, locals.user?.id, params.id);

    if (error instanceof BackendError) {
      return error.toJson();
    }

    return new InternalError().toJson();
  }
};
