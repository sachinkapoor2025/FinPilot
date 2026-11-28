import {
  boolean,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
  index,
} from "drizzle-orm/pg-core";

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
};

export const tenants = pgTable("tenants", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: varchar("name", { length: 200 }).notNull(),
  slug: varchar("slug", { length: 100 }).notNull(),
  status: varchar("status", { length: 32 }).notNull().default("active"),
  deployMode: varchar("deploy_mode", { length: 32 }).notNull().default("saas"),
  settings: jsonb("settings").$type<Record<string, unknown>>().default({}),
  ...timestamps,
}, (t) => [uniqueIndex("tenants_slug_uidx").on(t.slug)]);

export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id),
  email: varchar("email", { length: 320 }).notNull(),
  displayName: varchar("display_name", { length: 200 }).notNull(),
  passwordHash: text("password_hash").notNull(),
  status: varchar("status", { length: 32 }).notNull().default("active"),
  mfaEnabled: boolean("mfa_enabled").notNull().default(false),
  lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
  ...timestamps,
}, (t) => [
  uniqueIndex("users_tenant_email_uidx").on(t.tenantId, t.email),
  index("users_tenant_idx").on(t.tenantId),
]);

export const roles = pgTable("roles", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").references(() => tenants.id),
  key: varchar("key", { length: 64 }).notNull(),
  name: varchar("name", { length: 120 }).notNull(),
  description: text("description"),
  isSystem: boolean("is_system").notNull().default(false),
  ...timestamps,
}, (t) => [uniqueIndex("roles_tenant_key_uidx").on(t.tenantId, t.key)]);

export const permissions = pgTable("permissions", {
  id: uuid("id").defaultRandom().primaryKey(),
  key: varchar("key", { length: 120 }).notNull(),
  description: text("description"),
}, (t) => [uniqueIndex("permissions_key_uidx").on(t.key)]);

export const rolePermissions = pgTable("role_permissions", {
  roleId: uuid("role_id").notNull().references(() => roles.id),
  permissionId: uuid("permission_id").notNull().references(() => permissions.id),
}, (t) => [uniqueIndex("role_permissions_uidx").on(t.roleId, t.permissionId)]);

export const userRoles = pgTable("user_roles", {
  userId: uuid("user_id").notNull().references(() => users.id),
  roleId: uuid("role_id").notNull().references(() => roles.id),
}, (t) => [uniqueIndex("user_roles_uidx").on(t.userId, t.roleId)]);

export const businessUnits = pgTable("business_units", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id),
  name: varchar("name", { length: 200 }).notNull(),
  code: varchar("code", { length: 64 }),
  ...timestamps,
}, (t) => [index("business_units_tenant_idx").on(t.tenantId)]);

export const auditLogs = pgTable("audit_logs", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").references(() => tenants.id),
  actorUserId: uuid("actor_user_id"),
  action: varchar("action", { length: 120 }).notNull(),
  resourceType: varchar("resource_type", { length: 120 }).notNull(),
  resourceId: varchar("resource_id", { length: 120 }),
  ip: varchar("ip", { length: 64 }),
  detail: jsonb("detail").$type<Record<string, unknown>>().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [index("audit_logs_tenant_created_idx").on(t.tenantId, t.createdAt)]);

/** Stage 3 — Application intelligence */
export const applications = pgTable("applications", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id),
  name: varchar("name", { length: 200 }).notNull(),
  code: varchar("code", { length: 64 }),
  description: text("description"),
  businessUnitId: uuid("business_unit_id").references(() => businessUnits.id),
  lifecycle: varchar("lifecycle", { length: 32 }).notNull().default("active"),
  criticality: varchar("criticality", { length: 32 }).notNull().default("medium"),
  businessImpact: varchar("business_impact", { length: 32 }).notNull().default("medium"),
  hosting: varchar("hosting", { length: 64 }),
  techStack: jsonb("tech_stack").$type<Record<string, unknown>>().default({}),
  languages: jsonb("languages").$type<string[]>().default([]),
  frameworks: jsonb("frameworks").$type<string[]>().default([]),
  technicalDebtScore: integer("technical_debt_score"),
  unsupportedTech: jsonb("unsupported_tech").$type<string[]>().default([]),
  eolTech: jsonb("eol_tech").$type<string[]>().default([]),
  migrationStrategy: varchar("migration_strategy", { length: 32 }),
  cloudReadiness: integer("cloud_readiness"),
  estimatedMigrationCost: integer("estimated_migration_cost"),
  modernisationNotes: text("modernisation_notes"),
  riskScore: integer("risk_score"),
  status: varchar("status", { length: 32 }).notNull().default("active"),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
  ...timestamps,
}, (t) => [
  index("applications_tenant_idx").on(t.tenantId),
  index("applications_tenant_name_idx").on(t.tenantId, t.name),
  index("applications_tenant_criticality_idx").on(t.tenantId, t.criticality),
]);

export const applicationOwners = pgTable("application_owners", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id),
  applicationId: uuid("application_id").notNull().references(() => applications.id),
  userId: uuid("user_id").references(() => users.id),
  ownerType: varchar("owner_type", { length: 32 }).notNull(),
  displayName: varchar("display_name", { length: 200 }),
  email: varchar("email", { length: 320 }),
  ...timestamps,
}, (t) => [index("application_owners_app_idx").on(t.applicationId)]);

export const applicationDependencies = pgTable("application_dependencies", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id),
  fromApplicationId: uuid("from_application_id").notNull().references(() => applications.id),
  toApplicationId: uuid("to_application_id").references(() => applications.id),
  dependencyType: varchar("dependency_type", { length: 64 }).notNull().default("upstream"),
  externalName: varchar("external_name", { length: 200 }),
  notes: text("notes"),
  ...timestamps,
}, (t) => [index("application_dependencies_from_idx").on(t.fromApplicationId)]);

/** Connector framework — credentials never stored in plaintext app tables in prod (use Secrets Manager refs) */
export const integrations = pgTable("integrations", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id),
  key: varchar("key", { length: 64 }).notNull(),
  name: varchar("name", { length: 200 }).notNull(),
  category: varchar("category", { length: 64 }).notNull(),
  provider: varchar("provider", { length: 120 }).notNull(),
  status: varchar("status", { length: 32 }).notNull().default("not_configured"),
  config: jsonb("config").$type<Record<string, unknown>>().default({}),
  secretRef: varchar("secret_ref", { length: 320 }),
  lastSyncAt: timestamp("last_sync_at", { withTimezone: true }),
  lastSyncStatus: varchar("last_sync_status", { length: 64 }),
  lastError: text("last_error"),
  ...timestamps,
}, (t) => [
  uniqueIndex("integrations_tenant_key_uidx").on(t.tenantId, t.key),
  index("integrations_tenant_idx").on(t.tenantId),
]);

export type Tenant = typeof tenants.$inferSelect;
export type User = typeof users.$inferSelect;
export type Application = typeof applications.$inferSelect;
export type Integration = typeof integrations.$inferSelect;
