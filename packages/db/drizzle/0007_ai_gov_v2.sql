ALTER TABLE "ai_incidents" ADD COLUMN IF NOT EXISTS "timeline" jsonb DEFAULT '[]'::jsonb;--> statement-breakpoint
ALTER TABLE "ai_incidents" ADD COLUMN IF NOT EXISTS "root_cause" text;--> statement-breakpoint
ALTER TABLE "ai_incidents" ADD COLUMN IF NOT EXISTS "corrective_actions" jsonb DEFAULT '[]'::jsonb;--> statement-breakpoint
ALTER TABLE "ai_incidents" ADD COLUMN IF NOT EXISTS "forensics_preserved" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "ai_incidents" ADD COLUMN IF NOT EXISTS "notification_assessment" text;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "ai_control_definitions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL,
  "control_key" varchar(32) NOT NULL,
  "name" varchar(300) NOT NULL,
  "description" text,
  "category" varchar(64) NOT NULL,
  "risk_addressed" text,
  "asset_types" jsonb DEFAULT '[]'::jsonb,
  "regulatory_mappings" jsonb DEFAULT '[]'::jsonb,
  "owner_user_id" uuid,
  "lifecycle_status" varchar(64) DEFAULT 'implemented' NOT NULL,
  "test_procedure" text,
  "evidence_requirements" text,
  "test_frequency_days" integer DEFAULT 90 NOT NULL,
  "last_tested_at" timestamp with time zone,
  "next_test_at" timestamp with time zone,
  "last_test_result" varchar(32),
  "effectiveness_score" integer DEFAULT 0 NOT NULL,
  "exception_note" text,
  "remediation_owner_id" uuid,
  "remediation_deadline" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "ai_control_tests" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL,
  "control_definition_id" uuid NOT NULL,
  "result" varchar(32) NOT NULL,
  "evidence_refs" jsonb DEFAULT '[]'::jsonb,
  "notes" text,
  "tested_by_user_id" uuid,
  "tested_at" timestamp with time zone DEFAULT now() NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "ai_agents" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL,
  "key" varchar(64) NOT NULL,
  "name" varchar(200) NOT NULL,
  "description" text,
  "status" varchar(32) DEFAULT 'registered' NOT NULL,
  "risk_tier" varchar(32) DEFAULT 'limited' NOT NULL,
  "owner_user_id" uuid,
  "business_owner_user_id" uuid,
  "use_case_id" uuid,
  "parent_agent_id" uuid,
  "model_provider" varchar(64),
  "model_id" varchar(120),
  "instruction_version" varchar(64) DEFAULT 'v1',
  "autonomy_level" varchar(32) DEFAULT 'suggest' NOT NULL,
  "monthly_budget_tokens" integer DEFAULT 250000 NOT NULL,
  "tokens_used_month" integer DEFAULT 0 NOT NULL,
  "kill_switch_at" timestamp with time zone,
  "kill_reason" text,
  "memory_policy" jsonb DEFAULT '{}'::jsonb,
  "action_policy" jsonb DEFAULT '{"denyByDefault":true,"requireApprovalFor":["write_external","spend_money","change_permissions"]}'::jsonb,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "ai_agent_tools" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL,
  "agent_id" uuid NOT NULL,
  "tool_key" varchar(120) NOT NULL,
  "name" varchar(200) NOT NULL,
  "sensitivity" varchar(32) DEFAULT 'medium' NOT NULL,
  "allowed" boolean DEFAULT false NOT NULL,
  "requires_approval" boolean DEFAULT true NOT NULL,
  "mcp_server" varchar(200),
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "ai_agent_executions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL,
  "agent_id" uuid NOT NULL,
  "parent_agent_id" uuid,
  "session_id" varchar(120),
  "user_id" uuid,
  "tool_key" varchar(120),
  "tool_args_redacted" jsonb DEFAULT '{}'::jsonb,
  "permission_decision" varchar(32) DEFAULT 'deny' NOT NULL,
  "approval_decision" varchar(32),
  "result" varchar(32) DEFAULT 'blocked' NOT NULL,
  "tokens_used" integer DEFAULT 0 NOT NULL,
  "cost_micros" integer DEFAULT 0 NOT NULL,
  "policy_violations" jsonb DEFAULT '[]'::jsonb,
  "duration_ms" integer,
  "started_at" timestamp with time zone DEFAULT now() NOT NULL,
  "finished_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "ai_discovery_connectors" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL,
  "key" varchar(64) NOT NULL,
  "name" varchar(200) NOT NULL,
  "source_type" varchar(64) NOT NULL,
  "can_discover" jsonb DEFAULT '[]'::jsonb,
  "required_permissions" jsonb DEFAULT '[]'::jsonb,
  "limitations" text,
  "status" varchar(32) DEFAULT 'declared' NOT NULL,
  "last_success_at" timestamp with time zone,
  "last_failure_at" timestamp with time zone,
  "last_error" text,
  "coverage_note" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "ai_discovery_jobs" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL,
  "connector_id" uuid NOT NULL,
  "status" varchar(32) DEFAULT 'queued' NOT NULL,
  "assets_found" integer DEFAULT 0 NOT NULL,
  "summary" jsonb DEFAULT '{}'::jsonb,
  "started_at" timestamp with time zone,
  "finished_at" timestamp with time zone,
  "created_by_user_id" uuid,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "ai_discovery_assets" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL,
  "connector_id" uuid,
  "job_id" uuid,
  "name" varchar(300) NOT NULL,
  "asset_type" varchar(64) DEFAULT 'unknown' NOT NULL,
  "endpoint_or_url" varchar(1000),
  "confidence" integer DEFAULT 50 NOT NULL,
  "status" varchar(32) DEFAULT 'discovered' NOT NULL,
  "shadow_suspected" boolean DEFAULT true NOT NULL,
  "linked_use_case_id" uuid,
  "owner_user_id" uuid,
  "last_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
  "metadata" jsonb DEFAULT '{}'::jsonb,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "ai_security_assessments" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL,
  "target_type" varchar(64) NOT NULL,
  "target_id" varchar(120) NOT NULL,
  "suite_version" varchar(32) DEFAULT 'v1' NOT NULL,
  "scope" text,
  "authorised_by_user_id" uuid,
  "status" varchar(32) DEFAULT 'planned' NOT NULL,
  "started_at" timestamp with time zone,
  "finished_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "ai_security_findings_v2" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL,
  "assessment_id" uuid NOT NULL,
  "test_case" varchar(200) NOT NULL,
  "severity" varchar(32) DEFAULT 'medium' NOT NULL,
  "result" varchar(32) DEFAULT 'fail' NOT NULL,
  "detail" text,
  "remediation" text,
  "retest_status" varchar(32) DEFAULT 'open' NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "ai_eval_suites" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL,
  "name" varchar(200) NOT NULL,
  "metrics" jsonb DEFAULT '[]'::jsonb,
  "thresholds" jsonb DEFAULT '{}'::jsonb,
  "golden_dataset_ref" varchar(300),
  "notes" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "ai_eval_runs" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL,
  "suite_id" uuid NOT NULL,
  "target_ref" varchar(200) NOT NULL,
  "scores" jsonb DEFAULT '{}'::jsonb,
  "passed" boolean DEFAULT false NOT NULL,
  "judge_type" varchar(32) DEFAULT 'human' NOT NULL,
  "sampling_method" text,
  "notes" text,
  "ran_by_user_id" uuid,
  "ran_at" timestamp with time zone DEFAULT now() NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "ai_supply_components" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL,
  "component_type" varchar(64) NOT NULL,
  "name" varchar(300) NOT NULL,
  "version" varchar(120),
  "provider" varchar(200),
  "license" varchar(120),
  "provenance" text,
  "risk_score" integer DEFAULT 50 NOT NULL,
  "status" varchar(32) DEFAULT 'active' NOT NULL,
  "metadata" jsonb DEFAULT '{}'::jsonb,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "ai_reg_frameworks" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL,
  "key" varchar(64) NOT NULL,
  "name" varchar(200) NOT NULL,
  "jurisdiction" varchar(64) NOT NULL,
  "version" varchar(64) DEFAULT '1.0' NOT NULL,
  "effective_date" varchar(32),
  "source_url" varchar(500),
  "last_reviewed_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "ai_reg_obligations" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL,
  "framework_id" uuid NOT NULL,
  "reference" varchar(120) NOT NULL,
  "title" varchar(300) NOT NULL,
  "applicability" text,
  "control_keys" jsonb DEFAULT '[]'::jsonb,
  "status" varchar(32) DEFAULT 'mapped' NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "ai_evidence_nodes" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL,
  "node_type" varchar(64) NOT NULL,
  "ref_id" varchar(120),
  "label" varchar(300) NOT NULL,
  "integrity_hash" varchar(64),
  "verification_status" varchar(32) DEFAULT 'unverified' NOT NULL,
  "retention_class" varchar(32) DEFAULT 'standard' NOT NULL,
  "metadata" jsonb DEFAULT '{}'::jsonb,
  "collected_by_user_id" uuid,
  "collected_at" timestamp with time zone DEFAULT now() NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "ai_evidence_edges" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL,
  "from_node_id" uuid NOT NULL,
  "to_node_id" uuid NOT NULL,
  "relation" varchar(64) NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "ai_finops_entries" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL,
  "source_type" varchar(64) NOT NULL,
  "source_id" varchar(120),
  "provider" varchar(64),
  "tokens" integer DEFAULT 0 NOT NULL,
  "cost_micros" integer DEFAULT 0 NOT NULL,
  "is_estimate" boolean DEFAULT true NOT NULL,
  "occurred_at" timestamp with time zone DEFAULT now() NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "ai_cicd_gate_decisions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL,
  "gate_type" varchar(64) NOT NULL,
  "subject_ref" varchar(200) NOT NULL,
  "decision" varchar(32) NOT NULL,
  "reasons" jsonb DEFAULT '[]'::jsonb,
  "change_ticket" varchar(120),
  "requested_by" varchar(200),
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "ai_control_definitions_tenant_key_uidx" ON "ai_control_definitions" ("tenant_id","control_key");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "ai_agents_tenant_key_uidx" ON "ai_agents" ("tenant_id","key");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "ai_discovery_connectors_tenant_key_uidx" ON "ai_discovery_connectors" ("tenant_id","key");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "ai_reg_frameworks_tenant_key_uidx" ON "ai_reg_frameworks" ("tenant_id","key");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "ai_agents_tenant_idx" ON "ai_agents" ("tenant_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "ai_agent_executions_tenant_idx" ON "ai_agent_executions" ("tenant_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "ai_discovery_assets_tenant_idx" ON "ai_discovery_assets" ("tenant_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "ai_evidence_nodes_tenant_idx" ON "ai_evidence_nodes" ("tenant_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "ai_finops_entries_tenant_idx" ON "ai_finops_entries" ("tenant_id");
