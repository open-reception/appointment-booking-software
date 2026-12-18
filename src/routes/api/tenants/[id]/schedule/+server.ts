import { json } from "@sveltejs/kit";
import { ScheduleService, type TimeSlot } from "#lib/server/services/schedule-service.ts";
import {
  BackendError,
  InternalError,
  logError,
  ValidationError,
} from "#lib/server/utils/errors.ts";
import type { RequestHandler } from "@sveltejs/kit";
import { registerOpenAPIRoute } from "#lib/server/openapi.ts";
import logger from "#lib/logger/index.ts";
import { ensureItemIsWithinDeadlines } from "#lib/utils/deadlines.ts";

// Register OpenAPI documentation for GET
registerOpenAPIRoute("/tenants/{id}/schedule", "GET", {
  summary: "Get tenant schedule (available slots only)",
  description:
    "Retrieves available appointment slots for a specific tenant within a date range. This endpoint is designed for client-facing booking interfaces and only shows available time slots without existing appointments. This is a public endpoint that doesn't require authentication.",
  tags: ["Schedule", "Public", "Booking"],
  parameters: [
    {
      name: "id",
      in: "path",
      required: true,
      schema: { type: "string", format: "uuid" },
      description: "Tenant ID",
    },
    {
      name: "startDate",
      in: "query",
      required: true,
      schema: { type: "string", format: "date-time" },
      description: "Start date for the schedule range (ISO 8601 format with timezone)",
    },
    {
      name: "endDate",
      in: "query",
      required: true,
      schema: { type: "string", format: "date-time" },
      description: "End date for the schedule range (ISO 8601 format with timezone)",
    },
    {
      name: "channel",
      in: "query",
      required: true,
      schema: { type: "string", format: "uuid" },
      description: "Channel ID (UUID) to filter the schedule",
    },
    {
      name: "agent",
      in: "query",
      required: false,
      schema: { type: "string", format: "uuid" },
      description: "Agent ID (UUID) to filter the schedule",
    },
  ],
  responses: {
    "200": {
      description: "Schedule retrieved successfully",
      content: {
        "application/json": {
          schema: {
            type: "object",
            properties: {
              period: {
                type: "object",
                properties: {
                  startDate: {
                    type: "string",
                    format: "date-time",
                    description: "Query start date",
                  },
                  endDate: {
                    type: "string",
                    format: "date-time",
                    description: "Query end date",
                  },
                },
                required: ["startDate", "endDate"],
              },
              schedule: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    date: {
                      type: "string",
                      format: "date",
                      description: "Date in YYYY-MM-DD format",
                    },
                    channels: {
                      type: "object",
                      additionalProperties: true,
                      description:
                        "Available slots organized by channel ID (key-value pairs where key is channel UUID and value contains channel info and available slots only)",
                    },
                  },
                  required: ["date", "channels"],
                },
                description: "Daily schedule data with available slots only",
              },
            },
          },
        },
      },
    },
    "400": {
      description: "Invalid request parameters",
      content: {
        "application/json": {
          schema: { $ref: "#/components/schemas/Error" },
        },
      },
    },
    "404": {
      description: "Tenant not found",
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

export const GET: RequestHandler = async ({ params, url }) => {
  const log = logger.setContext("ScheduleAPI");

  try {
    const tenantId = params.id;

    if (!tenantId) {
      throw new ValidationError("Tenant ID is required");
    }

    // Parse query parameters for date range
    const startDateParam = url.searchParams.get("startDate");
    const endDateParam = url.searchParams.get("endDate");
    const timeZoneParam = url.searchParams.get("timeZone") || "UTC";
    const channelIdParam = url.searchParams.get("channel");
    const agentIdParam = url.searchParams.get("agent");

    // Limit public retrieval to only one channel at a time
    if (!channelIdParam) {
      throw new ValidationError("Channel ID is required");
    }

    if (!startDateParam || !endDateParam) {
      throw new ValidationError("Both startDate and endDate query parameters are required");
    }

    // Validate date format (ISO 8601 with timezone)
    const startDate = new Date(startDateParam);
    const endDate = new Date(endDateParam);

    if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
      throw new ValidationError(
        "Invalid date format. Use ISO 8601 format with timezone (YYYY-MM-DDTHH:mm:ss.sssZ or YYYY-MM-DDTHH:mm:ss±HH:mm)",
      );
    }

    if (startDate >= endDate) {
      throw new ValidationError("Start date must be before end date");
    }

    // Limit the time range to prevent excessive queries (max 3 months)
    const maxRangeMs = 91 * 24 * 60 * 60 * 1000; // ~3 months in milliseconds (91 days to be safe)
    if (endDate.getTime() - startDate.getTime() >= maxRangeMs) {
      throw new ValidationError("Date range cannot exceed 90 days");
    }

    log.debug("Getting schedule for tenant", {
      tenantId,
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString(),
      timeZone: timeZoneParam,
    });

    const scheduleService = await ScheduleService.forTenant(tenantId);
    const schedule = await scheduleService.getSchedule({
      tenantId,
      startDate: startDateParam,
      endDate: endDateParam,
      channelId: channelIdParam,
      agentId: agentIdParam || undefined,
      timeZone: timeZoneParam,
    });

    // Transform schedule to client-friendly format (remove appointments, simplify available slots)
    const clientSchedule = schedule.schedule.map((daySchedule) => ({
      date: daySchedule.date,
      channels: Object.fromEntries(
        Object.entries(daySchedule.channels)
          .filter(([, channelData]) => channelData.channel.isPublic && !channelData.channel.pause) // Only include public and non-paused channels
          .map(([channelId, channelData]) => {
            const deadlines = channelData.channel.deadlines;
            return [
              channelId,
              {
                channel: {
                  id: channelData.channel.id,
                  names: channelData.channel.names,
                  descriptions: channelData.channel.descriptions,
                  requiresConfirmation: channelData.channel.requiresConfirmation,
                  pause: channelData.channel.pause,
                },
                availableSlots: channelData.availableSlots.reduce((list: TimeSlot[], slot) => {
                  if (!ensureItemIsWithinDeadlines(new Date(slot.from), deadlines)) {
                    return list;
                  }
                  return [
                    ...list,
                    {
                      from: slot.from,
                      to: slot.to,
                      duration: slot.duration,
                      availableAgents: slot.availableAgents,
                    },
                  ];
                }, []),
              },
            ];
          }),
      ),
    }));

    const result = {
      period: schedule.period,
      schedule: clientSchedule,
    };

    log.debug("Schedule retrieved successfully", {
      tenantId,
      daysCount: clientSchedule.length,
      totalSlots: clientSchedule.reduce(
        (total, day) =>
          total +
          Object.values(day.channels).reduce(
            (dayTotal, channel) => dayTotal + channel.availableSlots.length,
            0,
          ),
        0,
      ),
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString(),
    });

    return json(result);
  } catch (error) {
    logError(log)("Error getting schedule", error, undefined, params.id);

    if (error instanceof BackendError) {
      return error.toJson();
    }

    return new InternalError().toJson();
  }
};
