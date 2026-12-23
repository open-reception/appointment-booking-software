import { SessionService } from "#lib/server/auth/session-service.ts";
import { UserService } from "#lib/server/services/user-service.ts";
import { WebAuthnService } from "#lib/server/auth/webauthn-service.ts";
import { ValidationError, NotFoundError } from "#lib/server/utils/errors.ts";
import { verifyPassphrase } from "#lib/server/utils/passphrase.ts";
import type { RequestHandler } from "./$types";
import { registerOpenAPIRoute } from "#lib/server/openapi.ts";
import { UniversalLogger } from "#lib/logger/index.ts";
import { TenantAdminService } from "#lib/server/services/tenant-admin-service.ts";
import { NODE_ENV } from "$app/env/private";
import { challengeThrottleService } from "#lib/server/services/challenge-throttle.ts";
import { getDatabaseErrorDetails } from "#lib/server/utils/database-error.ts";
import { DrizzleQueryError } from "drizzle-orm";

const logger = new UniversalLogger().setContext("AuthLoginAPI");

registerOpenAPIRoute("/auth/login", "POST", {
  summary: "Login with WebAuthn passkey or passphrase",
  description:
    "Authenticate user with WebAuthn passkey or passphrase and create session. For WebAuthn, first call /auth/challenge to get a challenge.",
  tags: ["Authentication"],
  requestBody: {
    description: "Authentication data (either WebAuthn credential or passphrase)",
    content: {
      "application/json": {
        schema: {
          type: "object",
          properties: {
            email: {
              type: "string",
              format: "email",
              description: "User's email address",
              example: "admin@example.com",
            },
            passphrase: {
              type: "string",
              description: "User's passphrase (alternative to WebAuthn)",
              example: "my-secure-passphrase-123",
            },
            credential: {
              type: "object",
              description: "WebAuthn credential data (alternative to passphrase)",
              properties: {
                id: { type: "string", description: "Credential ID" },
                response: {
                  type: "object",
                  description: "WebAuthn response data",
                  properties: {
                    authenticatorData: {
                      type: "string",
                      description: "Base64 encoded authenticator data",
                    },
                    signature: { type: "string", description: "Base64 encoded signature" },
                    userHandle: { type: "string", description: "User handle" },
                    clientDataJSON: {
                      type: "string",
                      description: "Base64 encoded client data JSON",
                    },
                  },
                  required: ["authenticatorData", "signature", "clientDataJSON"],
                },
              },
              required: ["id", "response"],
            },
          },
          required: ["email"],
        },
      },
    },
  },
  responses: {
    "200": {
      description: "Login successful",
      content: {
        "application/json": {
          schema: {
            type: "object",
            properties: {
              message: { type: "string", description: "Success message" },
              user: {
                type: "object",
                properties: {
                  id: { type: "string", description: "User ID" },
                  email: { type: "string", description: "User email" },
                  name: { type: "string", description: "User name" },
                  role: { type: "string", enum: ["GLOBAL_ADMIN", "TENANT_ADMIN", "STAFF"] },
                  tenantId: { type: "string", description: "Tenant ID (if applicable)" },
                },
                required: ["id", "email", "name", "role"],
              },
              expiresAt: {
                type: "string",
                format: "date-time",
                description: "Session expiration time",
              },
            },
            required: ["message", "user", "expiresAt"],
          },
        },
      },
    },
    "400": {
      description: "Invalid credentials or request data",
      content: {
        "application/json": {
          schema: { $ref: "#/components/schemas/Error" },
        },
      },
    },
    "401": {
      description: "Authentication failed",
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

export const POST: RequestHandler = async ({ request, cookies, getClientAddress, url }) => {
  try {
    const body = await request.json();
    const ipAddress = getClientAddress();
    const userAgent = request.headers.get("user-agent");

    logger.debug("Login attempt", {
      email: body.email,
      ipAddress,
      authMethod: body.passphrase ? "passphrase" : "webauthn",
    });

    const throttleResult = await challengeThrottleService.checkThrottle(
      body.email,
      body.passphrase ? "passphrase" : "passkey",
    );

    if (!throttleResult.allowed) {
      logger.warn("Login throttled", {
        email: body.email,
        retryAfterMs: throttleResult.retryAfterMs,
        failedAttempts: throttleResult.failedAttempts,
      });

      return Response.json(
        {
          error: "Too many failed attempts. Please try again later.",
          retryAfterMs: throttleResult.retryAfterMs,
        },
        {
          status: 429,
          headers: {
            "Retry-After": Math.ceil(throttleResult.retryAfterMs / 1000).toString(),
          },
        },
      );
    }

    // Validate that either passphrase or credential is provided
    if (!body.passphrase && !body.credential) {
      return Response.json(
        { error: "Either passphrase or WebAuthn credential must be provided" },
        { status: 400 },
      );
    }

    // Get user by email
    let user;
    try {
      user = await UserService.getUserByEmail(body.email);
    } catch (error) {
      if (error instanceof NotFoundError) {
        return Response.json({ error: "Invalid email or authentication method" }, { status: 401 });
      }
      throw error;
    }

    // Production-only: Validate subdomain for non-global admins
    if (NODE_ENV === "production") {
      const hostname = url.hostname;

      // Global admins can login from anywhere
      if (user.role !== "GLOBAL_ADMIN") {
        if (user.tenantId) {
          try {
            const tenantService = await TenantAdminService.getTenantById(user.tenantId);
            const tenant = tenantService.tenantData;

            if (!tenant || tenant.domain !== hostname) {
              logger.warn("Login attempt from wrong domain", {
                userId: user.id,
                email: user.email,
                expectedDomain: tenant?.domain,
                hostname,
                tenantId: user.tenantId,
              });
              return Response.json({ error: "Unknown user does for tenant" }, { status: 401 });
            }
          } catch (error) {
            logger.error("Failed to validate tenant for hostname login", {
              userId: user.id,
              tenantId: user.tenantId,
              hostname,
              error: String(error),
            });
            return Response.json({ error: "Unknown user does for tenant" }, { status: 401 });
          }
        } else {
          logger.warn("Login attempt from hostname by user without matching tenant", {
            userId: user.id,
            email: user.email,
            hostname,
            role: user.role,
          });
          return Response.json({ error: "Unknown user does for tenant" }, { status: 401 });
        }
      }
    }

    // Handle passphrase authentication
    if (body.passphrase) {
      if (!user.passphraseHash) {
        return Response.json(
          { error: "Passphrase authentication not enabled for this user" },
          { status: 401 },
        );
      }

      const isPassphraseValid = await verifyPassphrase(user.passphraseHash, body.passphrase);
      if (!isPassphraseValid) {
        await challengeThrottleService.recordFailedAttempt(body.email, "passphrase");
        return Response.json({ error: "Invalid passphrase" }, { status: 401 });
      }

      // Clear throttle on successful authentication
      await challengeThrottleService.clearThrottle(body.email, "passphrase");

      logger.debug("Passphrase authentication successful", { userId: user.id });
    }

    // Handle WebAuthn authentication
    let passkeyId: string | undefined;
    if (body.credential) {
      // Get the challenge from the session
      const challengeFromSession = cookies.get("webauthn-challenge");
      if (!challengeFromSession) {
        return Response.json(
          { error: "No WebAuthn challenge found. Please request a new challenge." },
          { status: 400 },
        );
      }

      // Clear the challenge cookie after use
      cookies.delete("webauthn-challenge", { path: "/" });

      const verificationResult = await WebAuthnService.verifyAuthentication(
        body.credential,
        challengeFromSession,
        url,
      );

      if (!verificationResult.verified) {
        // Record failed passkey attempt
        await challengeThrottleService.recordFailedAttempt(body.email, "passkey");
        return Response.json({ error: "Invalid WebAuthn credential" }, { status: 401 });
      }

      // Verify that the credential belongs to the user
      if (verificationResult.userId !== user.id) {
        return Response.json(
          { error: "WebAuthn credential does not belong to this user" },
          { status: 401 },
        );
      }

      logger.debug("WebAuthn authentication successful", { userId: user.id });

      // Clear throttle on successful authentication
      await challengeThrottleService.clearThrottle(body.email, "passkey");

      passkeyId = verificationResult.passkeyId;
    }

    const sessionData = await SessionService.createSession(
      user.id,
      ipAddress,
      userAgent || undefined,
      passkeyId,
    );

    // Set HTTP-only cookie for access token
    cookies.set("access_token", sessionData.accessToken, {
      httpOnly: true,
      secure: true,
      sameSite: "strict",
      path: "/",
      expires: sessionData.expiresAt,
    });

    logger.info("Login successful", {
      userId: sessionData.user.id,
      role: sessionData.user.role,
      authMethod: body.passphrase ? "passphrase" : "webauthn",
    });

    return Response.json({
      message: "Login successful",
      user: {
        id: sessionData.user.id,
        email: sessionData.user.email,
        name: sessionData.user.name,
        role: sessionData.user.role,
        tenantId: sessionData.user.tenantId,
      },
      expiresAt: sessionData.expiresAt.toISOString(),
    });
  } catch (error) {
    if (error instanceof DrizzleQueryError) {
      logger.error("Login database query failed", getDatabaseErrorDetails(error));
      return Response.json({ error: "Authentication failed" }, { status: 500 });
    }

    logger.error("Login error:", { error: String(error) });

    if (error instanceof ValidationError) {
      return Response.json({ error: error.message }, { status: 400 });
    }

    return Response.json({ error: "Authentication failed" }, { status: 401 });
  }
};
