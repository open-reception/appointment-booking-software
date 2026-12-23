/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { SessionService } from "../session-service";
import * as jwtUtils from "../jwt-utils";

// Mock dependencies
vi.mock("#lib/server/db/index.ts", () => ({
  db: {
    select: vi.fn(),
    insert: vi.fn(),
    update: vi.fn(),
  },
  centralDb: {
    select: vi.fn(),
    update: vi.fn(),
  },
}));
vi.mock("../jwt-utils");

const mockUser = {
  id: "test-user-id",
  email: "test@example.com",
  name: "Test User",
  role: "STAFF" as const,
  tenantId: "tenant-123",
  isActive: true,
  confirmationState: "ACCESS_GRANTED" as const,
  createdAt: new Date(),
  updatedAt: new Date(),
  lastLoginAt: null,
};

const mockSession = {
  id: "session-id",
  userId: "test-user-id",
  sessionToken: "session-token",
  accessToken: "access-token",
  refreshToken: "refresh-token",
  expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days from now
  lastUsedAt: new Date(),
  ipAddress: "127.0.0.1",
  userAgent: "test-agent",
  createdAt: new Date(),
  updatedAt: new Date(),
};

describe("SessionService.createSession", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("creates concurrent sessions with complete tokens and matching unique IDs", async () => {
    const { db } = await import("#lib/server/db/index.ts");
    const insertedTokens = new Set([""]);
    const insertValues = vi.fn((session: typeof mockSession & { passkeyId?: string }) => ({
      returning: async () => {
        if (!session.sessionToken || insertedTokens.has(session.sessionToken)) {
          throw new Error("Duplicate session token");
        }
        insertedTokens.add(session.sessionToken);
        return [session];
      },
    }));

    vi.mocked(db.select).mockReturnValue({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          limit: vi.fn().mockResolvedValue([mockUser]),
        }),
      }),
    } as any);
    vi.mocked(db.insert).mockReturnValue({ values: insertValues } as any);
    vi.mocked(db.update).mockReturnValue({
      set: vi.fn().mockReturnValue({ where: vi.fn().mockResolvedValue([]) }),
    } as any);
    vi.mocked(jwtUtils.generateTokens).mockImplementation(async (_user, id) => ({
      accessToken: `access-${id}`,
      refreshToken: `refresh-${id}`,
    }));

    const results = await Promise.all([
      SessionService.createSession(mockUser.id, "127.0.0.1", "test-agent", "passkey-1"),
      SessionService.createSession(mockUser.id, "127.0.0.1", "test-agent", "passkey-2"),
    ]);

    expect(insertValues).toHaveBeenCalledTimes(2);
    const first = insertValues.mock.calls[0][0];
    const second = insertValues.mock.calls[1][0];
    expect(first.id).not.toBe(second.id);
    for (const [index, session] of [first, second].entries()) {
      expect(session.id).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
      );
      expect(session.sessionToken).toBe(`access-${session.id}`);
      expect(session.accessToken).toBe(session.sessionToken);
      expect(session.refreshToken).toBe(`refresh-${session.id}`);
      expect(session.passkeyId).toBe(`passkey-${index + 1}`);
      expect(jwtUtils.generateTokens).toHaveBeenCalledWith(mockUser, session.id, session.passkeyId);
      expect(results[index].sessionToken).toBe(session.sessionToken);
      expect(results[index].accessToken).toBe(session.accessToken);
      expect(results[index].refreshToken).toBe(session.refreshToken);
    }
    expect(db.update).toHaveBeenCalledTimes(2);
  });

  it("does not insert a session if token generation fails", async () => {
    const { db } = await import("#lib/server/db/index.ts");
    vi.mocked(db.select).mockReturnValue({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          limit: vi.fn().mockResolvedValue([mockUser]),
        }),
      }),
    } as any);
    vi.mocked(jwtUtils.generateTokens).mockRejectedValue(new Error("Signing failed"));

    await expect(SessionService.createSession(mockUser.id)).rejects.toThrow("Signing failed");
    expect(db.insert).not.toHaveBeenCalled();
  });

  it("creates a signed access token for the persisted session ID", async () => {
    const { db } = await import("#lib/server/db/index.ts");
    const actualJwtUtils = await vi.importActual<typeof import("../jwt-utils")>("../jwt-utils");
    const insertValues = vi.fn((session: typeof mockSession) => ({
      returning: async () => [session],
    }));
    vi.mocked(db.select).mockReturnValue({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          limit: vi.fn().mockResolvedValue([mockUser]),
        }),
      }),
    } as any);
    vi.mocked(db.insert).mockReturnValue({ values: insertValues } as any);
    vi.mocked(db.update).mockReturnValue({
      set: vi.fn().mockReturnValue({ where: vi.fn().mockResolvedValue([]) }),
    } as any);
    vi.mocked(jwtUtils.generateTokens).mockImplementation(actualJwtUtils.generateTokens);

    const result = await SessionService.createSession(mockUser.id, undefined, undefined, "passkey");
    const inserted = insertValues.mock.calls[0][0];
    const payload = await actualJwtUtils.verifyAccessToken(result.accessToken);

    expect(payload).toMatchObject({
      userId: mockUser.id,
      sessionId: inserted.id,
      passkeyId: "passkey",
    });
    expect(result.sessionToken).toBe(result.accessToken);
  });
});

describe("SessionService.validateTokenWithDB", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should return user, sessionId and exp for valid token", async () => {
    const { db } = await import("#lib/server/db/index.ts");

    // Mock JWT verification
    const mockTokenData = {
      sessionId: "session-id",
      userId: "test-user-id",
      exp: Math.floor(Date.now() / 1000) + 3600,
    };
    vi.mocked(jwtUtils.verifyAccessToken).mockResolvedValue(mockTokenData);

    // Mock successful database query
    const mockQuery = vi.fn().mockResolvedValue([
      {
        user: mockUser,
        user_session: mockSession,
      },
    ]);

    vi.mocked(db.select).mockReturnValue({
      from: vi.fn().mockReturnValue({
        innerJoin: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            limit: mockQuery,
          }),
        }),
      }),
    } as any);

    vi.mocked(db.update).mockReturnValue({
      set: vi.fn().mockReturnValue({
        where: vi.fn().mockResolvedValue([]),
      }),
    } as any);

    const result = await SessionService.validateTokenWithDB("valid-token");

    expect(result).toEqual({
      user: mockUser,
      sessionId: "session-id",
      exp: mockSession.expiresAt,
    });
    expect(jwtUtils.verifyAccessToken).toHaveBeenCalledWith("valid-token");
  });

  it("should return null for invalid JWT token", async () => {
    vi.mocked(jwtUtils.verifyAccessToken).mockResolvedValue(null);

    const result = await SessionService.validateTokenWithDB("invalid-token");

    expect(result).toBeNull();
    expect(jwtUtils.verifyAccessToken).toHaveBeenCalledWith("invalid-token");
  });

  it("should return null for non-existent session", async () => {
    const { db } = await import("#lib/server/db/index.ts");

    const mockTokenData = {
      sessionId: "non-existent-session",
      userId: "test-user-id",
      exp: Math.floor(Date.now() / 1000) + 3600,
    };
    vi.mocked(jwtUtils.verifyAccessToken).mockResolvedValue(mockTokenData);

    // Mock empty database result
    const mockQuery = vi.fn().mockResolvedValue([]);
    vi.mocked(db.select).mockReturnValue({
      from: vi.fn().mockReturnValue({
        innerJoin: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            limit: mockQuery,
          }),
        }),
      }),
    } as any);

    const result = await SessionService.validateTokenWithDB("valid-token");

    expect(result).toBeNull();
  });

  it("should return null for inactive user", async () => {
    const { db } = await import("#lib/server/db/index.ts");

    const mockTokenData = {
      sessionId: "session-id",
      userId: "test-user-id",
      exp: Math.floor(Date.now() / 1000) + 3600,
    };
    vi.mocked(jwtUtils.verifyAccessToken).mockResolvedValue(mockTokenData);

    const inactiveUser = {
      ...mockUser,
      isActive: false,
    };

    const mockQuery = vi.fn().mockResolvedValue([
      {
        user: inactiveUser,
        user_session: mockSession,
      },
    ]);

    vi.mocked(db.select).mockReturnValue({
      from: vi.fn().mockReturnValue({
        innerJoin: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            limit: mockQuery,
          }),
        }),
      }),
    } as any);

    const result = await SessionService.validateTokenWithDB("valid-token");

    expect(result).toBeNull();
  });

  it("should return null and handle errors gracefully", async () => {
    vi.mocked(jwtUtils.verifyAccessToken).mockRejectedValue(new Error("JWT error"));

    const result = await SessionService.validateTokenWithDB("token");

    expect(result).toBeNull();
  });
});
