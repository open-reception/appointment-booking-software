/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("#lib/logger/index.ts", () => ({
  default: {
    setContext: vi.fn().mockReturnThis(),
    debug: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock("#lib/server/services/user-service.ts", () => ({
  UserService: {
    adminExists: vi.fn(),
    createUser: vi.fn(),
    addPasskey: vi.fn(),
  },
}));

vi.mock("#lib/server/auth/webauthn-service.ts", () => ({
  WebAuthnService: {
    verifyRegistration: vi.fn(),
  },
}));

vi.mock("sveltekit-superforms", () => ({
  superValidate: vi.fn(),
}));

vi.mock("sveltekit-superforms/adapters", () => ({
  zod4: vi.fn(),
}));

import { actions } from "../+page.server";
import { UserService } from "#lib/server/services/user-service.ts";
import { superValidate } from "sveltekit-superforms";

describe("create-admin-account setup action", () => {
  const formData = {
    email: "admin@example.com",
    language: "en" as const,
    type: "passphrase" as const,
    passphrase: "a-valid-passphrase-with-at-least-30-characters",
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(superValidate).mockResolvedValue({
      valid: true,
      data: formData,
      errors: {},
    } as any);
    vi.mocked(UserService.adminExists).mockResolvedValue(false);
    vi.mocked(UserService.createUser).mockResolvedValue({
      id: "admin-id",
      email: formData.email,
    } as any);
  });

  it("reports the created account so the form can continue to sign-in instead of the email wait page", async () => {
    const event = {
      request: new Request("http://localhost/setup/create-admin-account", {
        method: "POST",
      }),
      url: new URL("http://localhost/setup/create-admin-account"),
      cookies: { get: vi.fn() },
    } as any;

    const result = await actions.default(event);

    expect(result).toMatchObject({ accountCreated: true });
  });
});
