/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("#lib/server/services/user-service.ts", () => ({
  UserService: {
    adminExists: vi.fn(),
    createUser: vi.fn(),
  },
}));

vi.mock("#lib/server/auth/webauthn-service.ts", () => ({
  WebAuthnService: {
    verifyRegistration: vi.fn(),
  },
}));

vi.mock("#lib/logger/index.ts", () => ({
  default: {
    setContext: vi.fn().mockReturnThis(),
    debug: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock("#lib/server/openapi.ts", () => ({
  registerOpenAPIRoute: vi.fn(),
}));

import { POST } from "../+server";
import { UserService } from "#lib/server/services/user-service.ts";

const createEvent = (body: unknown) =>
  ({
    request: new Request("http://localhost/api/admin/init", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
    cookies: {
      get: vi.fn(),
      set: vi.fn(),
      delete: vi.fn(),
    },
    url: new URL("http://localhost/api/admin/init"),
    locals: {},
    params: {},
    route: { id: "/api/admin/init" },
  }) as any;

describe("POST /api/admin/init", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(UserService.adminExists).mockResolvedValue(false);
    vi.mocked(UserService.createUser).mockResolvedValue({
      id: "admin-id",
      email: "admin@example.com",
    } as any);
  });

  it("tells the operator to sign in immediately because the admin account is active", async () => {
    const response = await POST(
      createEvent({
        name: "Admin",
        email: "admin@example.com",
        passphrase: "a-valid-passphrase-with-at-least-30-characters",
      }),
    );
    const data = await response.json();

    expect(response.status).toBe(201);
    expect(data.message).toBe("Admin account created successfully. You can sign in now.");
    expect(data.message).not.toMatch(/check your email/i);
  });
});
