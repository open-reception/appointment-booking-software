/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { PUT } from "../+server";
import type { RequestEvent } from "@sveltejs/kit";

// Mock dependencies
vi.mock("#lib/server/services/appointment-service.ts", () => ({
  AppointmentService: {
    forTenant: vi.fn(),
  },
}));

vi.mock("#lib/logger/index.ts", () => ({
  default: {
    setContext: vi.fn(() => ({
      debug: vi.fn(),
      error: vi.fn(),
    })),
  },
}));

vi.mock("#lib/server/utils/permissions.ts", () => ({
  checkPermission: vi.fn(),
}));

import { AppointmentService } from "#lib/server/services/appointment-service.ts";
import {
  NotFoundError,
  AuthenticationError,
  AuthorizationError,
} from "#lib/server/utils/errors.ts";
import { checkPermission } from "#lib/server/utils/permissions.ts";

describe("Appointment Detail API Routes", () => {
  const mockTenantId = "123e4567-e89b-12d3-a456-426614174000";
  const mockAppointmentId = "456e7890-e12b-34d5-a678-901234567890";
  const mockAppointmentService = {
    getAppointmentById: vi.fn(),
    updateAppointmentByStaff: vi.fn(),
    deleteAppointment: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    (AppointmentService.forTenant as any).mockResolvedValue(mockAppointmentService);
    // Default: checkPermission passes
    vi.mocked(checkPermission).mockImplementation(() => {});
  });

  function createMockRequestEvent(overrides: Partial<RequestEvent> = {}): RequestEvent {
    return {
      params: { id: mockTenantId, appointmentId: mockAppointmentId },
      locals: {
        user: {
          userId: "user123",
          role: "TENANT_ADMIN",
          tenantId: mockTenantId,
        },
      } as any,
      ...overrides,
    } as RequestEvent;
  }

  function createMockRequest(body: unknown): Request {
    return { json: async () => body } as any;
  }

  describe("PUT /api/tenants/[id]/appointments/[appointmentId]", () => {
    it("should update the appointment successfully", async () => {
      mockAppointmentService.updateAppointmentByStaff.mockResolvedValue({
        agentId: "agent-456",
        appointmentDate: new Date("2024-01-15T11:00:00.000Z"),
      });

      const event = createMockRequestEvent({
        request: createMockRequest({
          agentId: "agent-456",
          appointmentDate: "2024-01-15T11:00:00.000Z",
          clientEmail: "client@example.com",
          clientLanguage: "de",
        }),
      });

      const response = await PUT(event);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.agentId).toBe("agent-456");
      expect(data.appointmentDate).toBe("2024-01-15T11:00:00.000Z");
      expect(mockAppointmentService.updateAppointmentByStaff).toHaveBeenCalledWith(
        mockAppointmentId,
        {
          agentId: "agent-456",
          appointmentDate: "2024-01-15T11:00:00.000Z",
          clientEmail: "client@example.com",
          clientLanguage: "de",
        },
        { email: "client@example.com", language: "de" },
      );
    });

    it("should update progress without sending client notification options", async () => {
      mockAppointmentService.updateAppointmentByStaff.mockResolvedValue({
        progress: "IN_PROGRESS",
      });

      const event = createMockRequestEvent({
        request: createMockRequest({
          progress: "IN_PROGRESS",
          clientEmail: "client@example.com",
          clientLanguage: "de",
        }),
      });

      const response = await PUT(event);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.progress).toBe("IN_PROGRESS");
      expect(mockAppointmentService.updateAppointmentByStaff).toHaveBeenCalledWith(
        mockAppointmentId,
        { progress: "IN_PROGRESS" },
        undefined,
      );
    });

    it.each([
      ["missing", {}],
      ["empty", { progress: "" }],
      ["null", { progress: null }],
      ["non-string", { progress: 42 }],
    ])("should reject %s progress values", async (_description, body) => {
      const event = createMockRequestEvent({
        request: createMockRequest(body),
      });

      const response = await PUT(event);
      const result = await response.json();

      expect(response.status).toBe(422);
      expect(result.error).toContain("Invalid request data");
      expect(mockAppointmentService.updateAppointmentByStaff).not.toHaveBeenCalled();
    });

    it("should return 403 when permission is denied for a progress update", async () => {
      vi.mocked(checkPermission).mockImplementationOnce(() => {
        throw new AuthorizationError("Insufficient permissions");
      });

      const event = createMockRequestEvent({
        request: createMockRequest({ progress: "IN_PROGRESS" }),
      });

      const response = await PUT(event);
      const result = await response.json();

      expect(response.status).toBe(403);
      expect(result.error).toBe("Insufficient permissions");
      expect(mockAppointmentService.updateAppointmentByStaff).not.toHaveBeenCalled();
    });

    it("should return 404 when the appointment for a progress update is not found", async () => {
      mockAppointmentService.updateAppointmentByStaff.mockRejectedValue(
        new NotFoundError("Appointment not found"),
      );

      const event = createMockRequestEvent({
        request: createMockRequest({ progress: "IN_PROGRESS" }),
      });

      const response = await PUT(event);
      const result = await response.json();

      expect(response.status).toBe(404);
      expect(result.error).toBe("Appointment not found");
      expect(mockAppointmentService.updateAppointmentByStaff).toHaveBeenCalledWith(
        mockAppointmentId,
        { progress: "IN_PROGRESS" },
        undefined,
      );
    });

    it("should return 500 when the service fails to update progress", async () => {
      mockAppointmentService.updateAppointmentByStaff.mockRejectedValue(
        new Error("Database error"),
      );

      const event = createMockRequestEvent({
        request: createMockRequest({ progress: "IN_PROGRESS" }),
      });

      const response = await PUT(event);
      const result = await response.json();

      expect(response.status).toBe(500);
      expect(result.error).toBe("Internal server error");
    });

    it("should return 400 for invalid request payload", async () => {
      const event = createMockRequestEvent({
        request: createMockRequest({ agentId: "agent-456" }),
      });

      const response = await PUT(event);
      const result = await response.json();

      expect(response.status).toBe(422);
      expect(result.error).toContain("Invalid request data");
      expect(mockAppointmentService.updateAppointmentByStaff).not.toHaveBeenCalled();
    });

    it("should return 403 when permission is denied", async () => {
      vi.mocked(checkPermission).mockImplementationOnce(() => {
        throw new AuthorizationError("Insufficient permissions");
      });

      const event = createMockRequestEvent({
        request: createMockRequest({
          agentId: "agent-456",
          appointmentDate: "2024-01-15T11:00:00.000Z",
        }),
      });

      const response = await PUT(event);
      const result = await response.json();

      expect(response.status).toBe(403);
      expect(result.error).toBe("Insufficient permissions");
      expect(mockAppointmentService.updateAppointmentByStaff).not.toHaveBeenCalled();
    });

    it("should return 403 when global admin tries to update appointments", async () => {
      vi.mocked(checkPermission).mockImplementationOnce(() => {
        throw new AuthorizationError("Insufficient permissions");
      });

      const event = createMockRequestEvent({
        locals: {
          user: {
            userId: "user123",
            role: "GLOBAL_ADMIN",
            tenantId: "different-tenant",
          },
        } as any,
        request: createMockRequest({
          agentId: "agent-456",
          appointmentDate: "2024-01-15T11:00:00.000Z",
        }),
      });

      const response = await PUT(event);
      const result = await response.json();

      expect(response.status).toBe(403);
      expect(result.error).toBe("Insufficient permissions");
      expect(mockAppointmentService.updateAppointmentByStaff).not.toHaveBeenCalled();
    });

    it("should return 401 for unauthenticated requests", async () => {
      vi.mocked(checkPermission).mockImplementationOnce(() => {
        throw new AuthenticationError("Authentication required");
      });

      const event = createMockRequestEvent({
        locals: { user: null } as any,
        request: createMockRequest({
          agentId: "agent-456",
          appointmentDate: "2024-01-15T11:00:00.000Z",
        }),
      });

      const response = await PUT(event);
      const result = await response.json();

      expect(response.status).toBe(401);
      expect(result.error).toBe("Authentication required");
      expect(mockAppointmentService.updateAppointmentByStaff).not.toHaveBeenCalled();
    });

    it("should return 404 when appointment is not found", async () => {
      mockAppointmentService.updateAppointmentByStaff.mockRejectedValue(
        new NotFoundError("Appointment not found"),
      );

      const event = createMockRequestEvent({
        request: createMockRequest({
          agentId: "agent-456",
          appointmentDate: "2024-01-15T11:00:00.000Z",
        }),
      });

      const response = await PUT(event);
      const result = await response.json();

      expect(response.status).toBe(404);
      expect(result.error).toBe("Appointment not found");
    });

    it("should return 422 for missing tenant ID", async () => {
      const event = createMockRequestEvent({
        params: { id: undefined, appointmentId: mockAppointmentId },
        request: createMockRequest({
          agentId: "agent-456",
          appointmentDate: "2024-01-15T11:00:00.000Z",
        }),
      });

      const response = await PUT(event);
      const data = await response.json();

      expect(response.status).toBe(422);
      expect(data.error).toBe("Tenant ID and appointment ID are required");
    });

    it("should return 422 for missing appointment ID", async () => {
      const event = createMockRequestEvent({
        params: { id: mockTenantId, appointmentId: undefined },
        request: createMockRequest({
          agentId: "agent-456",
          appointmentDate: "2024-01-15T11:00:00.000Z",
        }),
      });

      const response = await PUT(event);
      const data = await response.json();

      expect(response.status).toBe(422);
      expect(data.error).toBe("Tenant ID and appointment ID are required");
    });

    it("should return 500 for internal service errors", async () => {
      mockAppointmentService.updateAppointmentByStaff.mockRejectedValue(
        new Error("Database error"),
      );

      const event = createMockRequestEvent({
        request: createMockRequest({
          agentId: "agent-456",
          appointmentDate: "2024-01-15T11:00:00.000Z",
        }),
      });

      const response = await PUT(event);
      const result = await response.json();

      expect(response.status).toBe(500);
      expect(result.error).toBe("Internal server error");
    });
  });
});
