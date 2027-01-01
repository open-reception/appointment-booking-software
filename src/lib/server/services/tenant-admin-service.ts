import { centralDb, getTenantDb } from "../db";
import * as centralSchema from "../db/central-schema";
import { type InsertTenant } from "../db/central-schema";
import { TenantConfig } from "../db/tenant-config";
import { TenantMigrationService } from "./tenant-migration-service";

import { DATABASE_URL } from "$app/env/private";
import logger from "#lib/logger/index.ts";
import { and, count, eq, ne, not, or } from "drizzle-orm";
import { z } from "zod";
import { ConflictError, NotFoundError, ValidationError } from "../utils/errors";
import { isLinkValid, redactDbUrl } from "../utils/url";

type UpdateTenantBody = Partial<
  Pick<
    InsertTenant,
    | "longName"
    | "shortName"
    | "descriptions"
    | "languages"
    | "logo"
    | "domain"
    | "links"
    | "defaultLanguage"
    | "features"
  >
>;

if (!process.env.BUILDING && !DATABASE_URL) {
  throw new Error("DATABASE_URL is not set");
}

const tenantCreationSchema = z.object({
  shortName: z
    .string()
    .min(4)
    .max(15)
    .regex(/^[a-z0-9][a-z0-9-]*[a-z0-9]$/),
  domain: z
    .string()
    .min(1)
    .max(253)
    .toLowerCase()
    .regex(/^([a-z0-9]+(-[a-z0-9]+)*\.)*[a-z0-9]+(-[a-z0-9]+)*$/, "Invalid domain format"),
  features: z.array(z.string().min(1).max(25)).optional(),
});

export type TenantCreationRequest = z.infer<typeof tenantCreationSchema>;

export interface TenantConfiguration extends Record<string, string | number | boolean> {
  brandColor: string;
  maxChannels: number;
  maxTeamMembers: number;
  autoDeleteDays: number;
  requireEmail: boolean;
  requirePhone: boolean;
  nextChannelColor: number;
}

export class TenantAdminService {
  #config!: TenantConfig;
  #tenant: Awaited<centralSchema.SelectTenant> | null = null;
  #db: Awaited<ReturnType<typeof getTenantDb>> | null = null;

  private constructor(public readonly tenantId: string) {}

  static getConfigDefaults(): TenantConfiguration {
    return {
      brandColor: "#E11E15",
      maxChannels: -1,
      maxTeamMembers: -1,
      autoDeleteDays: 30,
      requireEmail: true,
      requirePhone: false,
      nextChannelColor: 0,
    };
  }

  static async createTenant(request: TenantCreationRequest) {
    const log = logger.setContext("TenantAdminService");

    const validation = tenantCreationSchema.safeParse(request);

    if (!validation.success) throw new ValidationError("Invalid tenant creation request");

    log.debug("Creating new tenant", {
      shortName: request.shortName,
      domain: request.domain,
    });

    // Check if tenant can be created without any duplications. Do not create tenant if:
    // - short name already exists
    // - domain already exists
    const tenantExists = await centralDb
      .select()
      .from(centralSchema.tenant)
      .where(
        or(
          eq(centralSchema.tenant.shortName, request.shortName),
          eq(centralSchema.tenant.domain, request.domain),
        ),
      );
    if (tenantExists.length > 0) {
      throw new ConflictError("Tenant with shortname or domain already exists");
    }

    const configuration = TenantAdminService.getConfigDefaults();

    const urlParts = DATABASE_URL?.split("/") ?? [];
    urlParts.pop();

    const newTenant: InsertTenant = {
      ...request,
      longName: "",
      databaseUrl: "",
      descriptions: { en: "" },
      languages: ["en"],
      defaultLanguage: "en",
      links: {
        website: "",
        imprint: "",
        privacyStatement: "",
      },
      domain: request.domain,
      features: request.features || [],
    };
    newTenant.databaseUrl = urlParts.join("/") + "/" + newTenant.shortName;

    try {
      const tenant = await centralDb.insert(centralSchema.tenant).values(newTenant).returning();

      log.debug("Tenant created in database", {
        tenantId: tenant[0].id,
        shortName: newTenant.shortName,
      });

      // Initialize tenant database with schema
      try {
        await TenantMigrationService.createAndInitializeTenantDatabase(newTenant.databaseUrl);
        log.debug("Tenant database initialized successfully", {
          tenantId: tenant[0].id,
          databaseUrl: newTenant.databaseUrl,
        });
      } catch (dbError) {
        log.error("Failed to initialize tenant database", {
          tenantId: tenant[0].id,
          databaseUrl: redactDbUrl(newTenant.databaseUrl),
          error: String(dbError),
        });

        // Clean up the tenant record if database initialization fails
        await centralDb
          .delete(centralSchema.tenant)
          .where(eq(centralSchema.tenant.id, tenant[0].id));
        throw new Error(`Failed to initialize tenant database: ${String(dbError)}`);
      }

      const config = await TenantConfig.create(tenant[0].id);
      for (const [key, value] of Object.entries(configuration)) {
        config.setConfig(key, value);
      }

      log.debug("Tenant configuration initialized", {
        tenantId: tenant[0].id,
        configCount: Object.keys(configuration).length,
      });

      const tenantService = new TenantAdminService(tenant[0].id);
      tenantService.#config = config;
      tenantService.#tenant = tenant[0];

      log.debug("Tenant service created successfully", { tenantId: tenant[0].id });

      return tenantService;
    } catch (error) {
      log.error("Failed to create tenant", {
        shortName: newTenant.shortName,
        error: String(error),
      });
      throw error;
    }
  }

  /**
   * Create a tenant admin service by its ID
   * @param id
   * @returns new TenantAdminService
   */
  static async getTenantById(id: string) {
    const log = logger.setContext("TenantAdminService");
    log.debug("Getting tenant by ID", { tenantId: id });

    try {
      const tenant = new TenantAdminService(id);
      tenant.#config = await TenantConfig.create(id);
      const data = await centralDb
        .select()
        .from(centralSchema.tenant)
        .where(eq(centralSchema.tenant.id, id))
        .limit(1);
      if (data.length > 0) {
        tenant.#tenant = data[0];
      } else {
        throw new NotFoundError(`Tenant with ID ${id} not found`);
      }

      log.debug("Tenant service loaded successfully", {
        tenantId: id,
        // Do not log logo to not spam logs
        data: {
          ...tenant.#tenant,
          databaseUrl: tenant.#tenant.databaseUrl
            ? redactDbUrl(tenant.#tenant.databaseUrl)
            : "<missing-db-url>",
          logo: tenant.#tenant.logo ? "removed-from-log-but-set" : null,
        },
      });
      return tenant;
    } catch (error) {
      log.error("Failed to get tenant by ID", { tenantId: id, error: String(error) });
      throw error;
    }
  }

  /**
   * Access the tenants configuration
   */
  get configuration() {
    return this.#config;
  }

  get tenantData() {
    return this.#tenant;
  }

  /**
   * Update tenant data (longName, shortName, descriptions, languages, logo)
   */

  async updateTenantData(updateData: UpdateTenantBody) {
    const filteredUpdateData: UpdateTenantBody = {
      longName: updateData.longName,
      descriptions: updateData.descriptions,
      languages: updateData.languages,
      defaultLanguage: updateData.defaultLanguage,
      logo: updateData.logo,
      links: updateData.links,
      domain: updateData.domain,
      features: updateData.features,
    };

    const log = logger.setContext("TenantAdminService");
    log.debug("Updating tenant data", {
      tenantId: this.tenantId,
      updateFields: Object.keys(filteredUpdateData),
    });

    if (filteredUpdateData.shortName) {
      throw new ValidationError("Shortname cannot be changed");
    }

    // Check each link
    if (filteredUpdateData.links) {
      for (const link of Object.values(filteredUpdateData.links)) {
        if (!isLinkValid(link)) {
          throw new ValidationError("Links must start with http or https or be empty");
        }
      }
    }

    // Check if domain is already in use
    if (filteredUpdateData.domain) {
      const domainExists = await centralDb
        .select()
        .from(centralSchema.tenant)
        .where(
          and(
            eq(centralSchema.tenant.domain, filteredUpdateData.domain),
            ne(centralSchema.tenant.id, this.tenantId),
          ),
        );
      if (domainExists.length > 0) {
        throw new ConflictError("Tenant with shortname or domain already exists");
      }
    }

    try {
      const result = await centralDb
        .update(centralSchema.tenant)
        .set({
          ...filteredUpdateData,
          updatedAt: new Date(),
        })
        .where(eq(centralSchema.tenant.id, this.tenantId))
        .returning({
          id: centralSchema.tenant.id,
          createdAt: centralSchema.tenant.createdAt,
          updatedAt: centralSchema.tenant.updatedAt,
          languages: centralSchema.tenant.languages,
          defaultLanguage: centralSchema.tenant.defaultLanguage,
          shortName: centralSchema.tenant.shortName,
          longName: centralSchema.tenant.longName,
          descriptions: centralSchema.tenant.descriptions || {},
          domain: centralSchema.tenant.domain,
          features: centralSchema.tenant.features,
          logo: centralSchema.tenant.logo,
          setupState: centralSchema.tenant.setupState,
          links: centralSchema.tenant.links,
        });

      if (!result[0]) {
        log.warn("Tenant update failed: Tenant not found", { tenantId: this.tenantId });
        throw new NotFoundError(`Tenant with ID ${this.tenantId} not found`);
      }

      log.debug("Tenant data updated successfully", {
        tenantId: this.tenantId,
        updateFields: Object.keys(filteredUpdateData),
      });

      return result[0];
    } catch (error) {
      if (error instanceof NotFoundError) throw error;
      log.error("Failed to update tenant data", {
        tenantId: this.tenantId,
        error: String(error),
      });
      throw error;
    }
  }

  /**
   * Update tenant configuration entries using TenantConfig
   */
  async updateTenantConfig(configUpdates: Record<string, boolean | number | string>) {
    const log = logger.setContext("TenantAdminService");
    log.debug("Updating tenant configuration", {
      tenantId: this.tenantId,
      configKeys: Object.keys(configUpdates),
    });

    try {
      const results = [];

      for (const [key, value] of Object.entries(configUpdates)) {
        await this.#config.setConfig(key, value);
        results.push({ key, value });
      }

      log.debug("Tenant configuration updated successfully", {
        tenantId: this.tenantId,
        configKeys: Object.keys(configUpdates),
        updatedCount: results.length,
      });

      if (this.#tenant?.setupState === "SETTINGS") {
        await this.setSetupState("AGENTS");
      }

      return results;
    } catch (error) {
      log.error("Failed to update tenant configuration", {
        tenantId: this.tenantId,
        configKeys: Object.keys(configUpdates),
        error: String(error),
      });
      throw error;
    }
  }

  /**
   * Set the setup state of the tenant
   */
  async setSetupState(setupState: centralSchema.SelectTenant["setupState"]) {
    const log = logger.setContext("TenantAdminService");
    log.debug("Setting tenant setup state", {
      tenantId: this.tenantId,
      setupState,
    });

    try {
      const result = await centralDb
        .update(centralSchema.tenant)
        .set({
          setupState,
          updatedAt: new Date(),
        })
        .where(eq(centralSchema.tenant.id, this.tenantId))
        .returning();

      if (!result[0]) {
        log.warn("Tenant setup state update failed: Tenant not found", { tenantId: this.tenantId });
        throw new NotFoundError(`Tenant with ID ${this.tenantId} not found`);
      }

      this.#tenant = result[0];

      log.debug("Tenant setup state updated successfully", {
        tenantId: this.tenantId,
        setupState,
      });

      return result[0];
    } catch (error) {
      if (error instanceof NotFoundError) throw error;
      log.error("Failed to set tenant setup state", {
        tenantId: this.tenantId,
        setupState,
        error: String(error),
      });
      throw error;
    }
  }

  /**
   * Get the tenant's database connection (cached)
   */
  async getDb() {
    const log = logger.setContext("TenantAdminService");

    if (!this.#db) {
      log.debug("Creating new tenant database connection", { tenantId: this.tenantId });
      try {
        this.#db = await getTenantDb(this.tenantId);
        log.debug("Tenant database connection established", { tenantId: this.tenantId });
      } catch (error) {
        log.error("Failed to establish tenant database connection", {
          tenantId: this.tenantId,
          error: String(error),
        });
        throw error;
      }
    } else {
      log.debug("Using cached tenant database connection", { tenantId: this.tenantId });
    }

    return this.#db;
  }

  /**
   * Validates and updates the setup state of a tenant. Called by other services after certain operations that might influence the setup state.
   */
  async validateSetupState() {
    const log = logger.setContext("TenantAdminService");
    log.debug("Validating tenant setup state", { tenantId: this.tenantId });

    if (!this.#tenant) {
      throw new NotFoundError(`Tenant with ID ${this.tenantId} not found`);
    }

    let newState = this.#tenant.setupState || "SETTINGS";

    // If it is SETTINGS, return. The tenant was not configured yet.
    if (newState === "SETTINGS") {
      log.debug("Tenant setup state validation complete - still in SETTINGS", {
        tenantId: this.tenantId,
      });
      return;
    }

    try {
      const db = await this.getDb();

      // Check for agents
      const { agent, channel, channelAgent, channelSlotTemplate } = await import(
        "../db/tenant-schema"
      );

      const agentCount = await db
        .select({ count: count() })
        .from(agent)
        .where(eq(agent.archived, false));

      if (agentCount[0].count === 0) {
        newState = "AGENTS";
      } else {
        // Check for channels
        const channels = await db.select().from(channel).where(eq(channel.archived, false));
        if (channels.length === 0) {
          newState = "CHANNELS";
        } else {
          if (channels.length > 0) {
            const channelAgents = await db.select().from(channelAgent);
            const channelSlots = await db.select().from(channelSlotTemplate);
            const completeChannel = channels.some((ch) => {
              const hasAgent = channelAgents.some((ca) => ca.channelId === ch.id);
              const hasSlotTemplate = channelSlots.some((cs) => cs.channelId === ch.id);
              const activeChannel = ch.pause === false;
              return activeChannel && hasAgent && hasSlotTemplate;
            });

            if (!completeChannel) {
              newState = "CHANNELS";
            } else {
              // Check for staff members
              const staffCount = await centralDb
                .select({ count: count() })
                .from(centralSchema.user)
                .where(
                  and(
                    eq(centralSchema.user.tenantId, this.tenantId),
                    or(
                      eq(centralSchema.user.role, "STAFF"),
                      eq(centralSchema.user.role, "TENANT_ADMIN"),
                    ),
                  ),
                );
              if (staffCount[0].count === 0) {
                newState = "STAFF";
              } else {
                newState = "READY";
              }
            }
          }
        }
      }

      // Only update if state has changed
      if (newState !== this.#tenant.setupState) {
        log.debug("Tenant setup state needs update", {
          tenantId: this.tenantId,
          currentState: this.#tenant.setupState,
          newState,
        });
        await this.setSetupState(newState);
      } else {
        log.debug("Tenant setup state validation complete - no change needed", {
          tenantId: this.tenantId,
          currentState: newState,
        });
      }
    } catch (error) {
      log.error("Failed to validate tenant setup state", { tenantId: this.tenantId, error });

      throw error;
    }
  }

  /**
   * Delete a tenant and all associated data
   * This operation:
   * - Drops the tenant's isolated database
   * - Deletes all non-global-admin users associated with the tenant
   * - Removes tenant assignment from global admins (sets tenantId to null)
   * - Removes the tenant record from the central database
   * - Cleans up tenant configuration entries
   *
   * @throws {NotFoundError} If the tenant doesn't exist
   * @throws {Error} If database operations fail
   */
  async deleteTenant() {
    const log = logger.setContext("TenantAdminService");
    log.info("Starting tenant deletion process", { tenantId: this.tenantId });

    // First, get tenant data to ensure it exists
    if (!this.#tenant) {
      const tenantData = await centralDb
        .select()
        .from(centralSchema.tenant)
        .where(eq(centralSchema.tenant.id, this.tenantId))
        .limit(1);

      if (!tenantData[0]) {
        log.warn("Tenant deletion failed: Tenant not found", { tenantId: this.tenantId });
        throw new NotFoundError(`Tenant with ID ${this.tenantId} not found`);
      }

      this.#tenant = tenantData[0];
    }

    const tenantDbUrl = this.#tenant.databaseUrl;
    const tenantShortName = this.#tenant.shortName;

    try {
      // Step 1: Handle users associated with this tenant
      log.debug("Processing tenant users", { tenantId: this.tenantId });

      // First, remove tenant assignment from global admins (they must not be deleted)
      const updatedGlobalAdmins = await centralDb
        .update(centralSchema.user)
        .set({
          tenantId: null,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(centralSchema.user.tenantId, this.tenantId),
            eq(centralSchema.user.role, "GLOBAL_ADMIN"),
          ),
        )
        .returning({
          id: centralSchema.user.id,
          email: centralSchema.user.email,
          role: centralSchema.user.role,
        });

      log.info("Removed tenant assignment from global admins", {
        tenantId: this.tenantId,
        updatedCount: updatedGlobalAdmins.length,
        updatedAdmins: updatedGlobalAdmins.map((u) => ({ id: u.id, email: u.email, role: u.role })),
      });

      // Remove tenant invitations before deleting users to avoid FK violations on createdUserId
      const deletedInvites = await centralDb
        .delete(centralSchema.userInvite)
        .where(eq(centralSchema.userInvite.tenantId, this.tenantId))
        .returning({
          id: centralSchema.userInvite.id,
          email: centralSchema.userInvite.email,
        });

      log.info("Deleted tenant user invitations", {
        tenantId: this.tenantId,
        deletedCount: deletedInvites.length,
      });

      // Then, delete non-global-admin users (TENANT_ADMIN, STAFF)
      const deletedUsers = await centralDb
        .delete(centralSchema.user)
        .where(
          and(
            eq(centralSchema.user.tenantId, this.tenantId),
            not(eq(centralSchema.user.role, "GLOBAL_ADMIN")),
          ),
        )
        .returning({
          id: centralSchema.user.id,
          email: centralSchema.user.email,
          role: centralSchema.user.role,
        });

      log.info("Deleted non-global-admin tenant users", {
        tenantId: this.tenantId,
        deletedCount: deletedUsers.length,
        deletedUsers: deletedUsers.map((u) => ({ id: u.id, email: u.email, role: u.role })),
      });

      // Step 2: Delete tenant configuration entries
      log.debug("Deleting tenant configuration entries", { tenantId: this.tenantId });

      const deletedConfigs = await centralDb
        .delete(centralSchema.tenantConfig)
        .where(eq(centralSchema.tenantConfig.tenantId, this.tenantId))
        .returning({
          id: centralSchema.tenantConfig.id,
          name: centralSchema.tenantConfig.name,
        });

      log.info("Deleted tenant configuration entries", {
        tenantId: this.tenantId,
        deletedCount: deletedConfigs.length,
      });

      // Step 3: Drop the tenant database
      log.debug("Dropping tenant database", {
        tenantId: this.tenantId,
        databaseUrl: tenantDbUrl,
        shortName: tenantShortName,
      });

      try {
        const dbConfig = TenantMigrationService.parseDatabaseUrl(tenantDbUrl);
        const adminConnectionString = `postgres://${dbConfig.username}:${dbConfig.password}@${dbConfig.host}:${dbConfig.port}/postgres`;

        // Import postgres here to avoid top-level import issues
        const { default: postgres } = await import("postgres");
        const adminClient = postgres(adminConnectionString);

        try {
          // Terminate all connections to the database first
          await adminClient.unsafe(`
            SELECT pg_terminate_backend(pg_stat_activity.pid)
            FROM pg_stat_activity
            WHERE pg_stat_activity.datname = '${dbConfig.database}'
              AND pid <> pg_backend_pid()
          `);

          // Drop the database
          await adminClient.unsafe(`DROP DATABASE IF EXISTS "${dbConfig.database}"`);

          log.info("Tenant database dropped successfully", {
            tenantId: this.tenantId,
            database: dbConfig.database,
          });
        } finally {
          await adminClient.end();
        }
      } catch (dbError) {
        log.error("Failed to drop tenant database", {
          tenantId: this.tenantId,
          databaseUrl: tenantDbUrl,
          error: String(dbError),
        });
        // Continue with tenant record deletion even if database drop fails
        // This allows cleanup of orphaned tenant records
      }

      // Step 4: Delete the tenant record from central database
      log.debug("Deleting tenant record from central database", { tenantId: this.tenantId });

      const deletedTenant = await centralDb
        .delete(centralSchema.tenant)
        .where(eq(centralSchema.tenant.id, this.tenantId))
        .returning();

      if (!deletedTenant[0]) {
        log.error("Failed to delete tenant record: Tenant not found", { tenantId: this.tenantId });
        throw new NotFoundError(`Tenant with ID ${this.tenantId} not found`);
      }

      log.info("Tenant deletion completed successfully", {
        tenantId: this.tenantId,
        shortName: tenantShortName,
        deletedUsersCount: deletedUsers.length,
        updatedGlobalAdminsCount: updatedGlobalAdmins.length,
        deletedConfigsCount: deletedConfigs.length,
      });

      // Clear cached data
      this.#tenant = null;
      this.#db = null;

      return {
        tenantId: this.tenantId,
        shortName: tenantShortName,
        deletedUsersCount: deletedUsers.length,
        updatedGlobalAdminsCount: updatedGlobalAdmins.length,
        deletedConfigsCount: deletedConfigs.length,
        deletedUsers: deletedUsers.map((u) => ({ id: u.id, email: u.email, role: u.role })),
        updatedGlobalAdmins: updatedGlobalAdmins.map((u) => ({
          id: u.id,
          email: u.email,
          role: u.role,
        })),
      };
    } catch (error) {
      log.error("Tenant deletion failed", {
        tenantId: this.tenantId,
        shortName: tenantShortName,
        error: String(error),
      });
      throw error;
    }
  }
}
