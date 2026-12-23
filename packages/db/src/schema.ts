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
  timeline: jsonb("timeline").$type<unknown[]>().default([]),
  rootCause: text("root_cause"),
  correctiveActions: jsonb("corrective_actions").$type<string[]>().default([]),
  forensicsPreserved: boolean("forensics_preserved").notNull().default(false),
  notificationAssessment: text("notification_assessment"),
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

/** AI Gov 2.0 — control effectiveness (Built ≠ effective) */
export const aiControlDefinitions = pgTable("ai_control_definitions", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id),
  controlKey: varchar("control_key", { length: 32 }).notNull(),
  name: varchar("name", { length: 300 }).notNull(),
  description: text("description"),
  category: varchar("category", { length: 64 }).notNull(),
  riskAddressed: text("risk_addressed"),
  assetTypes: jsonb("asset_types").$type<string[]>().default([]),
  regulatoryMappings: jsonb("regulatory_mappings").$type<string[]>().default([]),
  ownerUserId: uuid("owner_user_id").references(() => users.id),
  lifecycleStatus: varchar("lifecycle_status", { length: 64 }).notNull().default("implemented"),
  testProcedure: text("test_procedure"),
  evidenceRequirements: text("evidence_requirements"),
  testFrequencyDays: integer("test_frequency_days").notNull().default(90),
  lastTestedAt: timestamp("last_tested_at", { withTimezone: true }),
  nextTestAt: timestamp("next_test_at", { withTimezone: true }),
  lastTestResult: varchar("last_test_result", { length: 32 }),
  effectivenessScore: integer("effectiveness_score").notNull().default(0),
  exceptionNote: text("exception_note"),
  remediationOwnerId: uuid("remediation_owner_id").references(() => users.id),
  remediationDeadline: timestamp("remediation_deadline", { withTimezone: true }),
  ...timestamps,
}, (t) => [
  uniqueIndex("ai_control_definitions_tenant_key_uidx").on(t.tenantId, t.controlKey),
  index("ai_control_definitions_tenant_idx").on(t.tenantId),
]);

export const aiControlTests = pgTable("ai_control_tests", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id),
  controlDefinitionId: uuid("control_definition_id").notNull().references(() => aiControlDefinitions.id),
  result: varchar("result", { length: 32 }).notNull(),
  evidenceRefs: jsonb("evidence_refs").$type<string[]>().default([]),
  notes: text("notes"),
  testedByUserId: uuid("tested_by_user_id").references(() => users.id),
  testedAt: timestamp("tested_at", { withTimezone: true }).defaultNow().notNull(),
  ...timestamps,
}, (t) => [index("ai_control_tests_tenant_idx").on(t.tenantId)]);

/** Agentic AI governance */
export const aiAgents = pgTable("ai_agents", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id),
  key: varchar("key", { length: 64 }).notNull(),
  name: varchar("name", { length: 200 }).notNull(),
  description: text("description"),
  status: varchar("status", { length: 32 }).notNull().default("registered"),
  riskTier: varchar("risk_tier", { length: 32 }).notNull().default("limited"),
  ownerUserId: uuid("owner_user_id").references(() => users.id),
  businessOwnerUserId: uuid("business_owner_user_id").references(() => users.id),
  useCaseId: uuid("use_case_id").references(() => aiUseCases.id),
  parentAgentId: uuid("parent_agent_id"),
  modelProvider: varchar("model_provider", { length: 64 }),
  modelId: varchar("model_id", { length: 120 }),
  instructionVersion: varchar("instruction_version", { length: 64 }).default("v1"),
  autonomyLevel: varchar("autonomy_level", { length: 32 }).notNull().default("suggest"),
  monthlyBudgetTokens: integer("monthly_budget_tokens").notNull().default(250000),
  tokensUsedMonth: integer("tokens_used_month").notNull().default(0),
  killSwitchAt: timestamp("kill_switch_at", { withTimezone: true }),
  killReason: text("kill_reason"),
  memoryPolicy: jsonb("memory_policy").$type<Record<string, unknown>>().default({}),
  actionPolicy: jsonb("action_policy").$type<Record<string, unknown>>().default({
    denyByDefault: true,
    requireApprovalFor: ["write_external", "spend_money", "change_permissions"],
  }),
  ...timestamps,
}, (t) => [
  uniqueIndex("ai_agents_tenant_key_uidx").on(t.tenantId, t.key),
  index("ai_agents_tenant_idx").on(t.tenantId),
]);

export const aiAgentTools = pgTable("ai_agent_tools", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id),
  agentId: uuid("agent_id").notNull().references(() => aiAgents.id),
  toolKey: varchar("tool_key", { length: 120 }).notNull(),
  name: varchar("name", { length: 200 }).notNull(),
  sensitivity: varchar("sensitivity", { length: 32 }).notNull().default("medium"),
  allowed: boolean("allowed").notNull().default(false),
  requiresApproval: boolean("requires_approval").notNull().default(true),
  mcpServer: varchar("mcp_server", { length: 200 }),
  ...timestamps,
}, (t) => [index("ai_agent_tools_tenant_idx").on(t.tenantId)]);

export const aiAgentExecutions = pgTable("ai_agent_executions", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id),
  agentId: uuid("agent_id").notNull().references(() => aiAgents.id),
  parentAgentId: uuid("parent_agent_id"),
  sessionId: varchar("session_id", { length: 120 }),
  userId: uuid("user_id").references(() => users.id),
  toolKey: varchar("tool_key", { length: 120 }),
  toolArgsRedacted: jsonb("tool_args_redacted").$type<Record<string, unknown>>().default({}),
  permissionDecision: varchar("permission_decision", { length: 32 }).notNull().default("deny"),
  approvalDecision: varchar("approval_decision", { length: 32 }),
  result: varchar("result", { length: 32 }).notNull().default("blocked"),
  tokensUsed: integer("tokens_used").notNull().default(0),
  costMicros: integer("cost_micros").notNull().default(0),
  policyViolations: jsonb("policy_violations").$type<string[]>().default([]),
  durationMs: integer("duration_ms"),
  startedAt: timestamp("started_at", { withTimezone: true }).defaultNow().notNull(),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
  ...timestamps,
}, (t) => [
  index("ai_agent_executions_tenant_idx").on(t.tenantId),
  index("ai_agent_executions_agent_idx").on(t.agentId),
]);

/** Continuous discovery */
export const aiDiscoveryConnectors = pgTable("ai_discovery_connectors", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id),
  key: varchar("key", { length: 64 }).notNull(),
  name: varchar("name", { length: 200 }).notNull(),
  sourceType: varchar("source_type", { length: 64 }).notNull(),
  canDiscover: jsonb("can_discover").$type<string[]>().default([]),
  requiredPermissions: jsonb("required_permissions").$type<string[]>().default([]),
  limitations: text("limitations"),
  status: varchar("status", { length: 32 }).notNull().default("declared"),
  lastSuccessAt: timestamp("last_success_at", { withTimezone: true }),
  lastFailureAt: timestamp("last_failure_at", { withTimezone: true }),
  lastError: text("last_error"),
  coverageNote: text("coverage_note"),
  ...timestamps,
}, (t) => [
  uniqueIndex("ai_discovery_connectors_tenant_key_uidx").on(t.tenantId, t.key),
  index("ai_discovery_connectors_tenant_idx").on(t.tenantId),
]);

export const aiDiscoveryJobs = pgTable("ai_discovery_jobs", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id),
  connectorId: uuid("connector_id").notNull().references(() => aiDiscoveryConnectors.id),
  status: varchar("status", { length: 32 }).notNull().default("queued"),
  assetsFound: integer("assets_found").notNull().default(0),
  summary: jsonb("summary").$type<Record<string, unknown>>().default({}),
  startedAt: timestamp("started_at", { withTimezone: true }),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
  createdByUserId: uuid("created_by_user_id").references(() => users.id),
  ...timestamps,
}, (t) => [index("ai_discovery_jobs_tenant_idx").on(t.tenantId)]);

export const aiDiscoveryAssets = pgTable("ai_discovery_assets", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id),
  connectorId: uuid("connector_id").references(() => aiDiscoveryConnectors.id),
  jobId: uuid("job_id").references(() => aiDiscoveryJobs.id),
  name: varchar("name", { length: 300 }).notNull(),
  assetType: varchar("asset_type", { length: 64 }).notNull().default("unknown"),
  endpointOrUrl: varchar("endpoint_or_url", { length: 1000 }),
  confidence: integer("confidence").notNull().default(50),
  status: varchar("status", { length: 32 }).notNull().default("discovered"),
  shadowSuspected: boolean("shadow_suspected").notNull().default(true),
  linkedUseCaseId: uuid("linked_use_case_id").references(() => aiUseCases.id),
  ownerUserId: uuid("owner_user_id").references(() => users.id),
  lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).defaultNow().notNull(),
  metadata: jsonb("metadata").$type<Record<string, unknown>>().default({}),
  ...timestamps,
}, (t) => [index("ai_discovery_assets_tenant_idx").on(t.tenantId)]);

/** Security assessments */
export const aiSecurityAssessments = pgTable("ai_security_assessments", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id),
  targetType: varchar("target_type", { length: 64 }).notNull(),
  targetId: varchar("target_id", { length: 120 }).notNull(),
  suiteVersion: varchar("suite_version", { length: 32 }).notNull().default("v1"),
  scope: text("scope"),
  authorisedByUserId: uuid("authorised_by_user_id").references(() => users.id),
  status: varchar("status", { length: 32 }).notNull().default("planned"),
  startedAt: timestamp("started_at", { withTimezone: true }),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
  ...timestamps,
}, (t) => [index("ai_security_assessments_tenant_idx").on(t.tenantId)]);

export const aiSecurityFindings = pgTable("ai_security_findings_v2", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id),
  assessmentId: uuid("assessment_id").notNull().references(() => aiSecurityAssessments.id),
  testCase: varchar("test_case", { length: 200 }).notNull(),
  severity: varchar("severity", { length: 32 }).notNull().default("medium"),
  result: varchar("result", { length: 32 }).notNull().default("fail"),
  detail: text("detail"),
  remediation: text("remediation"),
  retestStatus: varchar("retest_status", { length: 32 }).notNull().default("open"),
  ...timestamps,
}, (t) => [index("ai_security_findings_v2_tenant_idx").on(t.tenantId)]);

/** Evaluation */
export const aiEvalSuites = pgTable("ai_eval_suites", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id),
  name: varchar("name", { length: 200 }).notNull(),
  metrics: jsonb("metrics").$type<string[]>().default([]),
  thresholds: jsonb("thresholds").$type<Record<string, number>>().default({}),
  goldenDatasetRef: varchar("golden_dataset_ref", { length: 300 }),
  notes: text("notes"),
  ...timestamps,
}, (t) => [index("ai_eval_suites_tenant_idx").on(t.tenantId)]);

export const aiEvalRuns = pgTable("ai_eval_runs", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id),
  suiteId: uuid("suite_id").notNull().references(() => aiEvalSuites.id),
  targetRef: varchar("target_ref", { length: 200 }).notNull(),
  scores: jsonb("scores").$type<Record<string, number>>().default({}),
  passed: boolean("passed").notNull().default(false),
  judgeType: varchar("judge_type", { length: 32 }).notNull().default("human"),
  samplingMethod: text("sampling_method"),
  notes: text("notes"),
  ranByUserId: uuid("ran_by_user_id").references(() => users.id),
  ranAt: timestamp("ran_at", { withTimezone: true }).defaultNow().notNull(),
  ...timestamps,
}, (t) => [index("ai_eval_runs_tenant_idx").on(t.tenantId)]);

/** Supply chain */
export const aiSupplyComponents = pgTable("ai_supply_components", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id),
  componentType: varchar("component_type", { length: 64 }).notNull(),
  name: varchar("name", { length: 300 }).notNull(),
  version: varchar("version", { length: 120 }),
  provider: varchar("provider", { length: 200 }),
  license: varchar("license", { length: 120 }),
  provenance: text("provenance"),
  riskScore: integer("risk_score").notNull().default(50),
  status: varchar("status", { length: 32 }).notNull().default("active"),
  metadata: jsonb("metadata").$type<Record<string, unknown>>().default({}),
  ...timestamps,
}, (t) => [index("ai_supply_components_tenant_idx").on(t.tenantId)]);

/** Regulatory intelligence */
export const aiRegFrameworks = pgTable("ai_reg_frameworks", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id),
  key: varchar("key", { length: 64 }).notNull(),
  name: varchar("name", { length: 200 }).notNull(),
  jurisdiction: varchar("jurisdiction", { length: 64 }).notNull(),
  version: varchar("version", { length: 64 }).notNull().default("1.0"),
  effectiveDate: varchar("effective_date", { length: 32 }),
  sourceUrl: varchar("source_url", { length: 500 }),
  lastReviewedAt: timestamp("last_reviewed_at", { withTimezone: true }),
  ...timestamps,
}, (t) => [
  uniqueIndex("ai_reg_frameworks_tenant_key_uidx").on(t.tenantId, t.key),
]);

export const aiRegObligations = pgTable("ai_reg_obligations", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id),
  frameworkId: uuid("framework_id").notNull().references(() => aiRegFrameworks.id),
  reference: varchar("reference", { length: 120 }).notNull(),
  title: varchar("title", { length: 300 }).notNull(),
  applicability: text("applicability"),
  controlKeys: jsonb("control_keys").$type<string[]>().default([]),
  status: varchar("status", { length: 32 }).notNull().default("mapped"),
  ...timestamps,
}, (t) => [index("ai_reg_obligations_tenant_idx").on(t.tenantId)]);

/** Evidence graph */
export const aiEvidenceNodes = pgTable("ai_evidence_nodes", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id),
  nodeType: varchar("node_type", { length: 64 }).notNull(),
  refId: varchar("ref_id", { length: 120 }),
  label: varchar("label", { length: 300 }).notNull(),
  integrityHash: varchar("integrity_hash", { length: 64 }),
  verificationStatus: varchar("verification_status", { length: 32 }).notNull().default("unverified"),
  retentionClass: varchar("retention_class", { length: 32 }).notNull().default("standard"),
  metadata: jsonb("metadata").$type<Record<string, unknown>>().default({}),
  collectedByUserId: uuid("collected_by_user_id").references(() => users.id),
  collectedAt: timestamp("collected_at", { withTimezone: true }).defaultNow().notNull(),
  ...timestamps,
}, (t) => [index("ai_evidence_nodes_tenant_idx").on(t.tenantId)]);

export const aiEvidenceEdges = pgTable("ai_evidence_edges", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id),
  fromNodeId: uuid("from_node_id").notNull().references(() => aiEvidenceNodes.id),
  toNodeId: uuid("to_node_id").notNull().references(() => aiEvidenceNodes.id),
  relation: varchar("relation", { length: 64 }).notNull(),
  ...timestamps,
}, (t) => [index("ai_evidence_edges_tenant_idx").on(t.tenantId)]);

/** FinOps */
export const aiFinopsEntries = pgTable("ai_finops_entries", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id),
  sourceType: varchar("source_type", { length: 64 }).notNull(),
  sourceId: varchar("source_id", { length: 120 }),
  provider: varchar("provider", { length: 64 }),
  tokens: integer("tokens").notNull().default(0),
  costMicros: integer("cost_micros").notNull().default(0),
  isEstimate: boolean("is_estimate").notNull().default(true),
  occurredAt: timestamp("occurred_at", { withTimezone: true }).defaultNow().notNull(),
  ...timestamps,
}, (t) => [index("ai_finops_entries_tenant_idx").on(t.tenantId)]);

/** CI/CD gate decisions */
export const aiCicdGateDecisions = pgTable("ai_cicd_gate_decisions", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id),
  gateType: varchar("gate_type", { length: 64 }).notNull(),
  subjectRef: varchar("subject_ref", { length: 200 }).notNull(),
  decision: varchar("decision", { length: 32 }).notNull(),
  reasons: jsonb("reasons").$type<string[]>().default([]),
  changeTicket: varchar("change_ticket", { length: 120 }),
  requestedBy: varchar("requested_by", { length: 200 }),
  ...timestamps,
}, (t) => [index("ai_cicd_gate_decisions_tenant_idx").on(t.tenantId)]);

/** Governance Builder: organisation context (one per tenant) */
export const orgProfiles = pgTable("org_profiles", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id),
  industry: varchar("industry", { length: 120 }),
  sizeBand: varchar("size_band", { length: 32 }),
  operatingRegions: jsonb("operating_regions").$type<string[]>().notNull().default([]),
  jurisdictions: jsonb("jurisdictions").$type<string[]>().notNull().default([]),
  description: text("description"),
  ...timestamps,
}, (t) => [uniqueIndex("org_profiles_tenant_uidx").on(t.tenantId)]);

/** Governance Builder: AI system inventory */
export const aiSystems = pgTable("ai_systems", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id),
  name: varchar("name", { length: 200 }).notNull(),
  description: text("description"),
  businessPurpose: text("business_purpose"),
  ownerUserId: uuid("owner_user_id").references(() => users.id),
  department: varchar("department", { length: 200 }),
  modelProvider: varchar("model_provider", { length: 120 }),
  modelName: varchar("model_name", { length: 200 }),
  modelVersion: varchar("model_version", { length: 120 }),
  deploymentType: varchar("deployment_type", { length: 32 }).notNull().default("unknown"),
  dataSources: jsonb("data_sources").$type<string[]>().notNull().default([]),
  personalDataUsage: varchar("personal_data_usage", { length: 32 }).notNull().default("unknown"),
  personalDataDetails: text("personal_data_details"),
  externalIntegrations: jsonb("external_integrations").$type<string[]>().notNull().default([]),
  userGroups: jsonb("user_groups").$type<string[]>().notNull().default([]),
  geographies: jsonb("geographies").$type<string[]>().notNull().default([]),
  businessImpact: varchar("business_impact", { length: 32 }).notNull().default("unknown"),
  humanOversight: text("human_oversight"),
  lifecycleStatus: varchar("lifecycle_status", { length: 32 }).notNull().default("planned"),
  useCaseId: uuid("use_case_id").references(() => aiUseCases.id),
  createdByUserId: uuid("created_by_user_id").references(() => users.id),
  ...timestamps,
}, (t) => [
  index("ai_systems_tenant_updated_idx").on(t.tenantId, t.updatedAt),
  index("ai_systems_tenant_lifecycle_idx").on(t.tenantId, t.lifecycleStatus),
]);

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
export type AiAgent = typeof aiAgents.$inferSelect;
export type AiDiscoveryAsset = typeof aiDiscoveryAssets.$inferSelect;

/** Governance Builder: framework versions an organisation has adopted (catalogue lives in data/) */
export const frameworkAdoptions = pgTable("framework_adoptions", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id),
  frameworkKey: varchar("framework_key", { length: 64 }).notNull(),
  frameworkId: varchar("framework_id", { length: 96 }).notNull(),
  applicabilityNote: text("applicability_note"),
  adoptedByUserId: uuid("adopted_by_user_id").references(() => users.id),
  ...timestamps,
}, (t) => [uniqueIndex("framework_adoptions_tenant_key_uidx").on(t.tenantId, t.frameworkKey)]);

/** Governance Builder: risk register. Scores are computed at read time, never stored. */
export const govRisks = pgTable("gov_risks", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id),
  code: varchar("code", { length: 16 }).notNull(),
  aiSystemId: uuid("ai_system_id").notNull().references(() => aiSystems.id),
  category: varchar("category", { length: 32 }).notNull(),
  description: text("description").notNull(),
  likelihood: integer("likelihood").notNull(),
  impact: integer("impact").notNull(),
  controlEffectiveness: varchar("control_effectiveness", { length: 16 }).notNull().default("none"),
  existingControls: text("existing_controls"),
  controlIds: jsonb("control_ids").$type<string[]>().notNull().default([]),
  ownerUserId: uuid("owner_user_id").references(() => users.id),
  mitigation: text("mitigation"),
  status: varchar("status", { length: 16 }).notNull().default("open"),
  ...timestamps,
}, (t) => [uniqueIndex("gov_risks_tenant_code_uidx").on(t.tenantId, t.code)]);

export const riskScoringConfigs = pgTable("risk_scoring_configs", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id),
  config: jsonb("config").$type<Record<string, number>>().notNull(),
  ...timestamps,
}, (t) => [uniqueIndex("risk_scoring_configs_tenant_uidx").on(t.tenantId)]);

export const govPolicies = pgTable("gov_policies", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id),
  type: varchar("type", { length: 32 }).notNull(),
  title: varchar("title", { length: 200 }).notNull(),
  sections: jsonb("sections").$type<Record<string, string>>().notNull(),
  reviewFrequency: varchar("review_frequency", { length: 64 }).notNull().default("Annual"),
  version: integer("version").notNull().default(1),
  status: varchar("status", { length: 16 }).notNull().default("draft"),
  ownerUserId: uuid("owner_user_id").references(() => users.id),
  submittedByUserId: uuid("submitted_by_user_id").references(() => users.id),
  approvedByUserId: uuid("approved_by_user_id").references(() => users.id),
  approvedAt: timestamp("approved_at", { withTimezone: true }),
  approvedVersion: integer("approved_version"),
  publishedAt: timestamp("published_at", { withTimezone: true }),
  publishedVersion: integer("published_version"),
  ...timestamps,
}, (t) => [uniqueIndex("gov_policies_tenant_type_uidx").on(t.tenantId, t.type)]);

export const govPolicyVersions = pgTable("gov_policy_versions", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id),
  policyId: uuid("policy_id").notNull().references(() => govPolicies.id),
  version: integer("version").notNull(),
  snapshot: jsonb("snapshot").$type<Record<string, unknown>>().notNull(),
  createdByUserId: uuid("created_by_user_id").references(() => users.id),
  ...timestamps,
}, (t) => [uniqueIndex("gov_policy_versions_uidx").on(t.policyId, t.version)]);

export const govControls = pgTable("gov_controls", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id),
  code: varchar("code", { length: 16 }).notNull(),
  name: varchar("name", { length: 200 }).notNull(),
  description: text("description"),
  objective: text("objective"),
  mappings: jsonb("mappings").$type<Array<{ frameworkId: string; ref: string }>>().notNull().default([]),
  aiSystemIds: jsonb("ai_system_ids").$type<string[]>().notNull().default([]),
  status: varchar("status", { length: 24 }).notNull().default("not_started"),
  ownerUserId: uuid("owner_user_id").references(() => users.id),
  evidenceRequirements: jsonb("evidence_requirements").$type<string[]>().notNull().default([]),
  testingProcedure: text("testing_procedure"),
  lastReviewedOn: varchar("last_reviewed_on", { length: 10 }),
  nextReviewOn: varchar("next_review_on", { length: 10 }),
  sourceRef: varchar("source_ref", { length: 128 }),
  ...timestamps,
}, (t) => [
  uniqueIndex("gov_controls_tenant_code_uidx").on(t.tenantId, t.code),
  uniqueIndex("gov_controls_tenant_source_uidx").on(t.tenantId, t.sourceRef),
]);

export const govEvidence = pgTable("gov_evidence", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id),
  title: varchar("title", { length: 200 }).notNull(),
  description: text("description"),
  evidenceDate: varchar("evidence_date", { length: 10 }),
  controlIds: jsonb("control_ids").$type<string[]>().notNull().default([]),
  ownerUserId: uuid("owner_user_id").references(() => users.id),
  status: varchar("status", { length: 16 }).notNull().default("submitted"),
  reviewedByUserId: uuid("reviewed_by_user_id").references(() => users.id),
  currentVersion: integer("current_version").notNull().default(1),
  ...timestamps,
}, (t) => [index("gov_evidence_tenant_idx").on(t.tenantId, t.status)]);

export const govEvidenceFiles = pgTable("gov_evidence_files", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id),
  evidenceId: uuid("evidence_id").notNull().references(() => govEvidence.id),
  version: integer("version").notNull(),
  fileName: varchar("file_name", { length: 200 }).notNull(),
  contentType: varchar("content_type", { length: 128 }).notNull(),
  sizeBytes: integer("size_bytes").notNull(),
  sha256: varchar("sha256", { length: 64 }).notNull(),
  storageKey: varchar("storage_key", { length: 200 }).notNull(),
  uploadedByUserId: uuid("uploaded_by_user_id").references(() => users.id),
  ...timestamps,
}, (t) => [uniqueIndex("gov_evidence_files_uidx").on(t.evidenceId, t.version)]);

/** Governance Builder: one Agent 1 run. Never edited; re-running creates a new row. */
export const govAssessments = pgTable("gov_assessments", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id),
  aiSystemId: uuid("ai_system_id").notNull().references(() => aiSystems.id),
  mode: varchar("mode", { length: 16 }).notNull(),
  model: varchar("model", { length: 120 }),
  aiError: varchar("ai_error", { length: 200 }),
  result: jsonb("result").$type<Record<string, unknown>>().notNull(),
  createdByUserId: uuid("created_by_user_id").references(() => users.id),
  ...timestamps,
}, (t) => [index("gov_assessments_tenant_idx").on(t.tenantId, t.createdAt)]);

export const govRecommendations = pgTable("gov_recommendations", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id),
  assessmentId: uuid("assessment_id").notNull().references(() => govAssessments.id),
  position: integer("position").notNull(),
  kind: varchar("kind", { length: 16 }).notNull(),
  title: text("title").notNull(),
  detail: text("detail").notNull(),
  rationale: text("rationale").notNull(),
  refs: jsonb("refs").$type<string[]>().notNull().default([]),
  basis: varchar("basis", { length: 8 }).notNull(),
  payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
  status: varchar("status", { length: 16 }).notNull().default("pending"),
  decidedByUserId: uuid("decided_by_user_id").references(() => users.id),
  decidedAt: timestamp("decided_at", { withTimezone: true }),
  decisionNote: text("decision_note"),
  resultType: varchar("result_type", { length: 16 }),
  resultId: uuid("result_id"),
  ...timestamps,
}, (t) => [index("gov_recommendations_assessment_idx").on(t.assessmentId, t.position)]);

/** Governance Builder: records shared with a future challenger agent. */
export const govAgentExecutions = pgTable("gov_agent_executions", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id),
  agentRole: varchar("agent_role", { length: 16 }).notNull(),
  agentName: varchar("agent_name", { length: 80 }).notNull(),
  mode: varchar("mode", { length: 16 }).notNull(),
  model: varchar("model", { length: 120 }),
  assessmentId: uuid("assessment_id").notNull().references(() => govAssessments.id),
  inputSnapshot: jsonb("input_snapshot").$type<Record<string, unknown>>().notNull(),
  inputSha256: varchar("input_sha256", { length: 64 }).notNull(),
  ...timestamps,
}, (t) => [index("gov_agent_executions_tenant_idx").on(t.tenantId, t.createdAt)]);

export const govAgentMessages = pgTable("gov_agent_messages", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id),
  executionId: uuid("execution_id").notNull().references(() => govAgentExecutions.id),
  fromRole: varchar("from_role", { length: 16 }).notNull(),
  toRole: varchar("to_role", { length: 16 }).notNull(),
  body: text("body").notNull(),
  ...timestamps,
}, (t) => [index("gov_agent_messages_tenant_idx").on(t.tenantId, t.createdAt)]);

export const govFindings = pgTable("gov_findings", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id),
  executionId: uuid("execution_id").notNull().references(() => govAgentExecutions.id),
  subjectType: varchar("subject_type", { length: 16 }).notNull(),
  subjectId: uuid("subject_id").notNull(),
  severity: varchar("severity", { length: 16 }).notNull(),
  title: varchar("title", { length: 200 }).notNull(),
  detail: text("detail").notNull(),
  status: varchar("status", { length: 24 }).notNull().default("open"),
  ...timestamps,
}, (t) => [index("gov_findings_tenant_idx").on(t.tenantId, t.createdAt)]);

export const govControlEvaluations = pgTable("gov_control_evaluations", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id),
  executionId: uuid("execution_id").notNull().references(() => govAgentExecutions.id),
  controlId: uuid("control_id").notNull().references(() => govControls.id),
  outcome: varchar("outcome", { length: 32 }).notNull(),
  reasoning: text("reasoning").notNull(),
  evidenceIds: jsonb("evidence_ids").$type<string[]>().notNull(),
  ...timestamps,
}, (t) => [index("gov_control_evaluations_tenant_idx").on(t.tenantId, t.createdAt)]);

export const govRemediations = pgTable("gov_remediations", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id),
  findingId: uuid("finding_id").notNull().references(() => govFindings.id),
  proposal: text("proposal").notNull(),
  status: varchar("status", { length: 24 }).notNull().default("pending_approval"),
  decidedByUserId: uuid("decided_by_user_id").references(() => users.id),
  ...timestamps,
}, (t) => [index("gov_remediations_tenant_idx").on(t.tenantId, t.createdAt)]);

export const govVerifications = pgTable("gov_verifications", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id),
  executionId: uuid("execution_id").notNull().references(() => govAgentExecutions.id),
  findingId: uuid("finding_id").notNull().references(() => govFindings.id),
  outcome: varchar("outcome", { length: 16 }).notNull(),
  reasoning: text("reasoning").notNull(),
  ...timestamps,
}, (t) => [index("gov_verifications_tenant_idx").on(t.tenantId, t.createdAt)]);
