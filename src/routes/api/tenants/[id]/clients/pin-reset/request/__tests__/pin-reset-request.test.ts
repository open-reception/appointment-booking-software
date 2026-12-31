/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { POST } from "../+server";

// Mock dependencies
vi.mock("#lib/server/services/client-pin-reset-service.ts", () => ({
  ClientPinResetService: {
    forTenant: vi.fn(),
  },
}));

vi.mock("#lib/server/utils/permissions.ts", () => ({
  checkPermission: vi.fn(),
}));

vi.mock("#lib/server/db/index.ts", () => ({
  getTenant: vi.fn(),
}));

vi.mock("$env/dynamic/private", () => ({
  env: {
    PUBLIC_APP_URL: "http://localhost:5173",
  },
}));

import { ClientPinResetService } from "#lib/server/services/client-pin-reset-service.ts";
import { checkPermission } from "#lib/server/utils/permissions.ts";
import { getTenant } from "#lib/server/db/index.ts";

describe("POST /api/tenants/[id]/clients/pin-reset/request", () => {
  const tenantId = "12345678-1234-4234-8234-123456789012";
  const emailHash = "2c26b46b68ffc68ff99b453c1d30413413422d706483bfa0f98a5e886266e7ae";
  const mockToken = "abcdef01-2345-6789-abcd-ef0123456789";

  const mockTenant = {
    id: tenantId,
    shortName: "testcorp",
    longName: "Test Corporation",
    databaseUrl: "postgresql://test",
  };

  const mockPinResetService = {
    createResetToken: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(checkPermission).mockResolvedValue(undefined);
    vi.mocked(getTenant).mockResolvedValue(mockTenant as any);
    vi.mocked(ClientPinResetService.forTenant).mockResolvedValue(mockPinResetService as any);
  });

  it("should create PIN reset token and return URL", async () => {
    mockPinResetService.createResetToken.mockResolvedValue(mockToken);

    const request = new Request("http://localhost/api", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ emailHash, clientLanguage: "de" }),
    });

    const result = await POST({
      params: { id: tenantId },
      request,
      locals: { user: { id: "staff-123", role: "STAFF" } } as any,
    } as any);

    expect(result.status).toBe(200);
    const data = await result.json();

    expect(data).toHaveProperty("message");
    expect(data).toHaveProperty("emailHash", emailHash.slice(0, 8));
    expect(data).toHaveProperty("resetUrl");
    expect(data.resetUrl).toContain(mockToken);

    expect(checkPermission).toHaveBeenCalledWith(
      { user: { id: "staff-123", role: "STAFF" } },
      tenantId,
    );
    expect(ClientPinResetService.forTenant).toHaveBeenCalledWith(tenantId);
    expect(mockPinResetService.createResetToken).toHaveBeenCalledWith(emailHash, 60);
  });

  it("should use default language when not provided", async () => {
    mockPinResetService.createResetToken.mockResolvedValue(mockToken);

    const request = new Request("http://localhost/api", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ emailHash }),
    });

    const result = await POST({
      params: { id: tenantId },
      request,
      locals: { user: { id: "staff-123", role: "STAFF" } } as any,
    } as any);

    expect(result.status).toBe(200);
    const data = await result.json();
    expect(data).toHaveProperty("resetUrl");
  });

  it("should return 400 for invalid email hash", async () => {
    const request = new Request("http://localhost/api", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ emailHash: "invalid" }),
    });

    const result = await POST({
      params: { id: tenantId },
      request,
      locals: { user: { id: "staff-123", role: "STAFF" } } as any,
    } as any);

    expect(result.status).toBe(400);
    const data = await result.json();
    expect(data).toHaveProperty("error");
  });

  it("should check permissions", async () => {
    vi.mocked(checkPermission).mockRejectedValue(new Error("Forbidden"));

    const request = new Request("http://localhost/api", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ emailHash }),
    });

    const response = await POST({
      params: { id: tenantId },
      request,
      locals: { user: { id: "user-123", role: "STAFF" } } as any,
    } as any);

    expect(response.status).toBe(500);

    expect(checkPermission).toHaveBeenCalledWith(
      { user: { id: "user-123", role: "STAFF" } },
      tenantId,
    );
  });
});
