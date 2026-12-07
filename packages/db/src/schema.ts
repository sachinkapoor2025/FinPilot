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
  /** AES-GCM ciphertext of TOTP secret (base64); null when MFA off */
  mfaSecret: text("mfa_secret"),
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

/** AML/KYC investigation cases — AI assist only; no auto-SAR */
export const investigationCases = pgTable("investigation_cases", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id),
  caseNumber: varchar("case_number", { length: 64 }).notNull(),
  pack: varchar("pack", { length: 64 }).notNull().default("aml_kyc"),
  title: varchar("title", { length: 300 }).notNull(),
  status: varchar("status", { length: 32 }).notNull().default("open"),
  severity: varchar("severity", { length: 32 }).notNull().default("medium"),
  alertSource: varchar("alert_source", { length: 120 }),
  customerRef: varchar("customer_ref", { length: 200 }),
  summary: text("summary"),
  facts: jsonb("facts").$type<Record<string, unknown>>().default({}),
  signals: jsonb("signals").$type<string[]>().default([]),
  hypotheses: jsonb("hypotheses").$type<
    Array<{ text: string; confidence?: string; source: "human" | "ai"; runId?: string }>
  >().default([]),
  narrativeDraft: text("narrative_draft"),
  narrativeFinal: text("narrative_final"),
  playbookProblemIds: jsonb("playbook_problem_ids").$type<string[]>().default([]),
  assignedToUserId: uuid("assigned_to_user_id").references(() => users.id),
  createdByUserId: uuid("created_by_user_id").references(() => users.id),
  closedAt: timestamp("closed_at", { withTimezone: true }),
  ...timestamps,
}, (t) => [
  uniqueIndex("investigation_cases_tenant_number_uidx").on(t.tenantId, t.caseNumber),
  index("investigation_cases_tenant_idx").on(t.tenantId),
  index("investigation_cases_tenant_status_idx").on(t.tenantId, t.status),
]);

export const caseEvidence = pgTable("case_evidence", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id),
  caseId: uuid("case_id").notNull().references(() => investigationCases.id),
  kind: varchar("kind", { length: 64 }).notNull().default("note"),
  label: varchar("label", { length: 300 }).notNull(),
  content: text("content"),
  sourceSystem: varchar("source_system", { length: 120 }),
  citation: varchar("citation", { length: 500 }),
  metadata: jsonb("metadata").$type<Record<string, unknown>>().default({}),
  createdByUserId: uuid("created_by_user_id").references(() => users.id),
  ...timestamps,
}, (t) => [
  index("case_evidence_case_idx").on(t.caseId),
  index("case_evidence_tenant_idx").on(t.tenantId),
]);

export const agentRuns = pgTable("agent_runs", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id),
  caseId: uuid("case_id").references(() => investigationCases.id),
  agentKey: varchar("agent_key", { length: 120 }).notNull(),
  agentVersion: varchar("agent_version", { length: 64 }).notNull().default("0.1.0"),
  status: varchar("status", { length: 32 }).notNull().default("succeeded"),
  trigger: varchar("trigger", { length: 64 }).notNull().default("manual"),
  input: jsonb("input").$type<Record<string, unknown>>().default({}),
  output: jsonb("output").$type<Record<string, unknown>>().default({}),
  steps: jsonb("steps").$type<
    Array<{ name: string; detail?: string; at: string }>
  >().default([]),
  modelProvider: varchar("model_provider", { length: 64 }).notNull().default("playbook"),
  modelId: varchar("model_id", { length: 120 }).notNull().default("finpilot-aml-playbook-v1"),
  startedAt: timestamp("started_at", { withTimezone: true }).defaultNow().notNull(),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
  createdByUserId: uuid("created_by_user_id").references(() => users.id),
  ...timestamps,
}, (t) => [
  index("agent_runs_tenant_idx").on(t.tenantId),
  index("agent_runs_case_idx").on(t.caseId),
]);

/** Human-in-the-loop approvals — agents cannot self-approve */
export const approvalRequests = pgTable("approval_requests", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id),
  caseId: uuid("case_id").references(() => investigationCases.id),
  agentRunId: uuid("agent_run_id").references(() => agentRuns.id),
  type: varchar("type", { length: 64 }).notNull(),
  title: varchar("title", { length: 300 }).notNull(),
  status: varchar("status", { length: 32 }).notNull().default("pending"),
  level: integer("level").notNull().default(1),
  payload: jsonb("payload").$type<Record<string, unknown>>().default({}),
  requestedByUserId: uuid("requested_by_user_id").references(() => users.id),
  decidedByUserId: uuid("decided_by_user_id").references(() => users.id),
  decisionNote: text("decision_note"),
  decidedAt: timestamp("decided_at", { withTimezone: true }),
  ...timestamps,
}, (t) => [
  index("approval_requests_tenant_idx").on(t.tenantId),
  index("approval_requests_tenant_status_idx").on(t.tenantId, t.status),
  index("approval_requests_case_idx").on(t.caseId),
]);

/** URL / app attack-surface scans — serverless Lambda HTTP probes only */
export const scanTargets = pgTable("scan_targets", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id),
  url: varchar("url", { length: 2000 }).notNull(),
  label: varchar("label", { length: 200 }),
  applicationId: uuid("application_id").references(() => applications.id),
  createdByUserId: uuid("created_by_user_id").references(() => users.id),
  ...timestamps,
}, (t) => [
  index("scan_targets_tenant_idx").on(t.tenantId),
]);

export const scanRuns = pgTable("scan_runs", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id),
  targetId: uuid("target_id").notNull().references(() => scanTargets.id),
  status: varchar("status", { length: 32 }).notNull().default("queued"),
  trigger: varchar("trigger", { length: 64 }).notNull().default("manual"),
  summary: jsonb("summary").$type<Record<string, unknown>>().default({}),
  scores: jsonb("scores").$type<Record<string, number>>().default({}),
  errorMessage: text("error_message"),
  startedAt: timestamp("started_at", { withTimezone: true }),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
  createdByUserId: uuid("created_by_user_id").references(() => users.id),
  ...timestamps,
}, (t) => [
  index("scan_runs_tenant_idx").on(t.tenantId),
  index("scan_runs_target_idx").on(t.targetId),
  index("scan_runs_tenant_status_idx").on(t.tenantId, t.status),
]);

export const findings = pgTable("findings", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id),
  scanRunId: uuid("scan_run_id").references(() => scanRuns.id),
  applicationId: uuid("application_id").references(() => applications.id),
  module: varchar("module", { length: 64 }).notNull(),
  severity: varchar("severity", { length: 32 }).notNull().default("medium"),
  title: varchar("title", { length: 400 }).notNull(),
  detail: text("detail"),
  category: varchar("category", { length: 120 }),
  confidence: varchar("confidence", { length: 32 }).notNull().default("scanner_signal"),
  status: varchar("status", { length: 32 }).notNull().default("open"),
  evidence: jsonb("evidence").$type<Record<string, unknown>>().default({}),
  problemLibraryId: varchar("problem_library_id", { length: 64 }),
  remediation: text("remediation"),
  ...timestamps,
}, (t) => [
  index("findings_tenant_idx").on(t.tenantId),
  index("findings_tenant_module_idx").on(t.tenantId, t.module),
  index("findings_tenant_status_idx").on(t.tenantId, t.status),
  index("findings_scan_run_idx").on(t.scanRunId),
]);

/** Operational AI use-case register — owners, risk tier, kill switch */
export const aiUseCases = pgTable("ai_use_cases", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id),
  key: varchar("key", { length: 64 }).notNull(),
  name: varchar("name", { length: 200 }).notNull(),
  description: text("description"),
  intendedPurpose: text("intended_purpose"),
  riskTier: varchar("risk_tier", { length: 32 }).notNull().default("limited"),
  status: varchar("status", { length: 32 }).notNull().default("draft"),
  ownerUserId: uuid("owner_user_id").references(() => users.id),
  challengerUserId: uuid("challenger_user_id").references(() => users.id),
  humanOversight: varchar("human_oversight", { length: 32 }).notNull().default("required"),
  decisionBinding: boolean("decision_binding").notNull().default(false),
  vendorOrInternal: varchar("vendor_or_internal", { length: 32 }).notNull().default("internal"),
  modelRefs: jsonb("model_refs").$type<unknown[]>().default([]),
  systemPromptHash: varchar("system_prompt_hash", { length: 64 }),
  killSwitchAt: timestamp("kill_switch_at", { withTimezone: true }),
  killReason: text("kill_reason"),
  /** EU AI Act Annex III style category code, e.g. creditworthiness */
  annexIiiCategory: varchar("annex_iii_category", { length: 120 }),
  dpiaStatus: varchar("dpia_status", { length: 32 }).notNull().default("not_started"),
  dpiaCompletedAt: timestamp("dpia_completed_at", { withTimezone: true }),
  residencyRegion: varchar("residency_region", { length: 64 }).notNull().default("ap-south-1"),
  allowedProviders: jsonb("allowed_providers").$type<string[]>().default(["playbook"]),
  disclosureRequired: boolean("disclosure_required").notNull().default(true),
  raci: jsonb("raci").$type<Record<string, string>>().default({}),
  retentionDays: integer("retention_days").notNull().default(365),
  monthlyTokenBudget: integer("monthly_token_budget").notNull().default(500000),
  tokensUsedMonth: integer("tokens_used_month").notNull().default(0),
  ...timestamps,
}, (t) => [
  uniqueIndex("ai_use_cases_tenant_key_uidx").on(t.tenantId, t.key),
  index("ai_use_cases_tenant_idx").on(t.tenantId),
  index("ai_use_cases_tenant_status_idx").on(t.tenantId, t.status),
  index("ai_use_cases_tenant_risk_idx").on(t.tenantId, t.riskTier),
]);

/** Shadow AI / declared AI tools discovered or reported */
export const aiShadowTools = pgTable("ai_shadow_tools", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id),
  name: varchar("name", { length: 200 }).notNull(),
  domainOrUrl: varchar("domain_or_url", { length: 500 }),
  source: varchar("source", { length: 64 }).notNull().default("manual"),
  riskScore: integer("risk_score").notNull().default(5),
  dataClasses: jsonb("data_classes").$type<string[]>().default([]),
  status: varchar("status", { length: 32 }).notNull().default("detected"),
  linkedUseCaseId: uuid("linked_use_case_id").references(() => aiUseCases.id),
  notes: text("notes"),
  discoveredByUserId: uuid("discovered_by_user_id").references(() => users.id),
  ...timestamps,
}, (t) => [
  index("ai_shadow_tools_tenant_idx").on(t.tenantId),
  index("ai_shadow_tools_tenant_status_idx").on(t.tenantId, t.status),
]);

/** Vendor / SaaS AI TPRM */
export const aiVendors = pgTable("ai_vendors", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id),
  name: varchar("name", { length: 200 }).notNull(),
  category: varchar("category", { length: 64 }).notNull().default("llm_api"),
  dpaStatus: varchar("dpa_status", { length: 32 }).notNull().default("missing"),
  subprocessors: jsonb("subprocessors").$type<string[]>().default([]),
  dataResidency: varchar("data_residency", { length: 120 }),
  questionnaire: jsonb("questionnaire").$type<Record<string, unknown>>().default({}),
  riskRating: varchar("risk_rating", { length: 32 }).notNull().default("medium"),
  status: varchar("status", { length: 32 }).notNull().default("active"),
  linkedUseCaseId: uuid("linked_use_case_id").references(() => aiUseCases.id),
  ...timestamps,
}, (t) => [index("ai_vendors_tenant_idx").on(t.tenantId)]);

/** Training / fine-tune dataset registry */
export const aiDatasets = pgTable("ai_datasets", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id),
  name: varchar("name", { length: 200 }).notNull(),
  purpose: text("purpose"),
  licenseType: varchar("license_type", { length: 120 }).notNull().default("proprietary"),
  licenseAttestation: text("license_attestation"),
  lawfulBasis: varchar("lawful_basis", { length: 120 }),
  containsPii: boolean("contains_pii").notNull().default(false),
  sourceSystems: jsonb("source_systems").$type<string[]>().default([]),
  useCaseId: uuid("use_case_id").references(() => aiUseCases.id),
  status: varchar("status", { length: 32 }).notNull().default("registered"),
  ...timestamps,
}, (t) => [index("ai_datasets_tenant_idx").on(t.tenantId)]);

/** Lineage: source → transform → model → output */
export const aiLineageEvents = pgTable("ai_lineage_events", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id),
  useCaseId: uuid("use_case_id").references(() => aiUseCases.id),
  agentRunId: uuid("agent_run_id").references(() => agentRuns.id),
  stage: varchar("stage", { length: 64 }).notNull(),
  entityType: varchar("entity_type", { length: 64 }).notNull(),
  entityId: varchar("entity_id", { length: 200 }),
  detail: jsonb("detail").$type<Record<string, unknown>>().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
  index("ai_lineage_tenant_idx").on(t.tenantId),
  index("ai_lineage_use_case_idx").on(t.useCaseId),
]);

/** Drift / post-market surveillance snapshots */
export const aiDriftSnapshots = pgTable("ai_drift_snapshots", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id),
  useCaseId: uuid("use_case_id").notNull().references(() => aiUseCases.id),
  metricKey: varchar("metric_key", { length: 64 }).notNull(),
  baselineValue: integer("baseline_value"),
  observedValue: integer("observed_value").notNull(),
  threshold: integer("threshold"),
  status: varchar("status", { length: 32 }).notNull().default("ok"),
  notes: text("notes"),
  recordedAt: timestamp("recorded_at", { withTimezone: true }).defaultNow().notNull(),
  ...timestamps,
}, (t) => [
  index("ai_drift_tenant_idx").on(t.tenantId),
  index("ai_drift_use_case_idx").on(t.useCaseId),
]);

/** Bias / fairness test records */
export const aiFairnessTests = pgTable("ai_fairness_tests", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id),
  useCaseId: uuid("use_case_id").notNull().references(() => aiUseCases.id),
  testName: varchar("test_name", { length: 200 }).notNull(),
  method: varchar("method", { length: 64 }).notNull().default("disparate_impact"),
  result: varchar("result", { length: 32 }).notNull().default("pass"),
  metrics: jsonb("metrics").$type<Record<string, unknown>>().default({}),
  remediation: text("remediation"),
  testedAt: timestamp("tested_at", { withTimezone: true }).defaultNow().notNull(),
  testedByUserId: uuid("tested_by_user_id").references(() => users.id),
  ...timestamps,
}, (t) => [index("ai_fairness_tenant_idx").on(t.tenantId)]);

/** Model registry lifecycle */
export const aiModelVersions = pgTable("ai_model_versions", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id),
  useCaseId: uuid("use_case_id").references(() => aiUseCases.id),
  provider: varchar("provider", { length: 64 }).notNull(),
  modelId: varchar("model_id", { length: 120 }).notNull(),
  versionLabel: varchar("version_label", { length: 64 }).notNull().default("v1"),
  stage: varchar("stage", { length: 32 }).notNull().default("dev"),
  promptHash: varchar("prompt_hash", { length: 64 }),
  changeTicket: varchar("change_ticket", { length: 120 }),
  challengerOfId: uuid("challenger_of_id"),
  validationNotes: text("validation_notes"),
  promotedAt: timestamp("promoted_at", { withTimezone: true }),
  ...timestamps,
}, (t) => [
  index("ai_model_versions_tenant_idx").on(t.tenantId),
  uniqueIndex("ai_model_versions_tenant_model_ver_uidx").on(
    t.tenantId,
    t.provider,
    t.modelId,
    t.versionLabel,
  ),
]);

/** AI incidents */
export const aiIncidents = pgTable("ai_incidents", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id),
  useCaseId: uuid("use_case_id").references(() => aiUseCases.id),
  title: varchar("title", { length: 300 }).notNull(),
  severity: varchar("severity", { length: 32 }).notNull().default("medium"),
  status: varchar("status", { length: 32 }).notNull().default("open"),
  category: varchar("category", { length: 64 }).notNull().default("output_harm"),
  summary: text("summary"),
  regulatorReportDraft: text("regulator_report_draft"),
  containmentActions: jsonb("containment_actions").$type<string[]>().default([]),
  openedByUserId: uuid("opened_by_user_id").references(() => users.id),
  closedAt: timestamp("closed_at", { withTimezone: true }),
  ...timestamps,
}, (t) => [
  index("ai_incidents_tenant_idx").on(t.tenantId),
  index("ai_incidents_tenant_status_idx").on(t.tenantId, t.status),
]);

/** Multi-jurisdiction control mapping */
export const aiControlMappings = pgTable("ai_control_mappings", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id),
  controlKey: varchar("control_key", { length: 120 }).notNull(),
  title: varchar("title", { length: 300 }).notNull(),
  regimes: jsonb("regimes").$type<string[]>().default([]),
  finpilotCapability: varchar("finpilot_capability", { length: 120 }),
  status: varchar("status", { length: 32 }).notNull().default("implemented"),
  evidencePath: varchar("evidence_path", { length: 300 }),
  notes: text("notes"),
  ...timestamps,
}, (t) => [
  uniqueIndex("ai_control_mappings_tenant_key_uidx").on(t.tenantId, t.controlKey),
  index("ai_control_mappings_tenant_idx").on(t.tenantId),
]);

/** RAG corpus with ACL */
export const aiRagDocuments = pgTable("ai_rag_documents", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id),
  useCaseId: uuid("use_case_id").references(() => aiUseCases.id),
  title: varchar("title", { length: 300 }).notNull(),
  content: text("content"),
  classification: varchar("classification", { length: 64 }).notNull().default("internal"),
  allowedRoles: jsonb("allowed_roles").$type<string[]>().default([]),
  allowedUserIds: jsonb("allowed_user_ids").$type<string[]>().default([]),
  status: varchar("status", { length: 32 }).notNull().default("active"),
  ...timestamps,
}, (t) => [index("ai_rag_documents_tenant_idx").on(t.tenantId)]);

/** Prompt-injection / security check results */
export const aiSecurityChecks = pgTable("ai_security_checks", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id),
  agentRunId: uuid("agent_run_id").references(() => agentRuns.id),
  useCaseId: uuid("use_case_id").references(() => aiUseCases.id),
  checkType: varchar("check_type", { length: 64 }).notNull(),
  severity: varchar("severity", { length: 32 }).notNull().default("info"),
  finding: text("finding").notNull(),
  blocked: boolean("blocked").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [index("ai_security_checks_tenant_idx").on(t.tenantId)]);

export type Tenant = typeof tenants.$inferSelect;
export type User = typeof users.$inferSelect;
export type Application = typeof applications.$inferSelect;
export type Integration = typeof integrations.$inferSelect;
export type InvestigationCase = typeof investigationCases.$inferSelect;
export type CaseEvidence = typeof caseEvidence.$inferSelect;
export type AgentRun = typeof agentRuns.$inferSelect;
export type ApprovalRequest = typeof approvalRequests.$inferSelect;
export type ScanTarget = typeof scanTargets.$inferSelect;
export type ScanRun = typeof scanRuns.$inferSelect;
export type Finding = typeof findings.$inferSelect;
export type AiUseCase = typeof aiUseCases.$inferSelect;
export type AiShadowTool = typeof aiShadowTools.$inferSelect;
export type AiVendor = typeof aiVendors.$inferSelect;
export type AiDataset = typeof aiDatasets.$inferSelect;
export type AiIncident = typeof aiIncidents.$inferSelect;
export type AiModelVersion = typeof aiModelVersions.$inferSelect;
