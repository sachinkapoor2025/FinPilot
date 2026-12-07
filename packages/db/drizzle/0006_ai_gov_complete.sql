ALTER TABLE "ai_use_cases" ADD COLUMN IF NOT EXISTS "annex_iii_category" varchar(120);--> statement-breakpoint
ALTER TABLE "ai_use_cases" ADD COLUMN IF NOT EXISTS "dpia_status" varchar(32) DEFAULT 'not_started' NOT NULL;--> statement-breakpoint
ALTER TABLE "ai_use_cases" ADD COLUMN IF NOT EXISTS "dpia_completed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "ai_use_cases" ADD COLUMN IF NOT EXISTS "residency_region" varchar(64) DEFAULT 'ap-south-1' NOT NULL;--> statement-breakpoint
ALTER TABLE "ai_use_cases" ADD COLUMN IF NOT EXISTS "allowed_providers" jsonb DEFAULT '["playbook"]'::jsonb;--> statement-breakpoint
ALTER TABLE "ai_use_cases" ADD COLUMN IF NOT EXISTS "disclosure_required" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "ai_use_cases" ADD COLUMN IF NOT EXISTS "raci" jsonb DEFAULT '{}'::jsonb;--> statement-breakpoint
ALTER TABLE "ai_use_cases" ADD COLUMN IF NOT EXISTS "retention_days" integer DEFAULT 365 NOT NULL;--> statement-breakpoint
ALTER TABLE "ai_use_cases" ADD COLUMN IF NOT EXISTS "monthly_token_budget" integer DEFAULT 500000 NOT NULL;--> statement-breakpoint
ALTER TABLE "ai_use_cases" ADD COLUMN IF NOT EXISTS "tokens_used_month" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "ai_shadow_tools" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"name" varchar(200) NOT NULL,
	"domain_or_url" varchar(500),
	"source" varchar(64) DEFAULT 'manual' NOT NULL,
	"risk_score" integer DEFAULT 5 NOT NULL,
	"data_classes" jsonb DEFAULT '[]'::jsonb,
	"status" varchar(32) DEFAULT 'detected' NOT NULL,
	"linked_use_case_id" uuid,
	"notes" text,
	"discovered_by_user_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "ai_vendors" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"name" varchar(200) NOT NULL,
	"category" varchar(64) DEFAULT 'llm_api' NOT NULL,
	"dpa_status" varchar(32) DEFAULT 'missing' NOT NULL,
	"subprocessors" jsonb DEFAULT '[]'::jsonb,
	"data_residency" varchar(120),
	"questionnaire" jsonb DEFAULT '{}'::jsonb,
	"risk_rating" varchar(32) DEFAULT 'medium' NOT NULL,
	"status" varchar(32) DEFAULT 'active' NOT NULL,
	"linked_use_case_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "ai_datasets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"name" varchar(200) NOT NULL,
	"purpose" text,
	"license_type" varchar(120) DEFAULT 'proprietary' NOT NULL,
	"license_attestation" text,
	"lawful_basis" varchar(120),
	"contains_pii" boolean DEFAULT false NOT NULL,
	"source_systems" jsonb DEFAULT '[]'::jsonb,
	"use_case_id" uuid,
	"status" varchar(32) DEFAULT 'registered' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "ai_lineage_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"use_case_id" uuid,
	"agent_run_id" uuid,
	"stage" varchar(64) NOT NULL,
	"entity_type" varchar(64) NOT NULL,
	"entity_id" varchar(200),
	"detail" jsonb DEFAULT '{}'::jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "ai_drift_snapshots" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"use_case_id" uuid NOT NULL,
	"metric_key" varchar(64) NOT NULL,
	"baseline_value" integer,
	"observed_value" integer NOT NULL,
	"threshold" integer,
	"status" varchar(32) DEFAULT 'ok' NOT NULL,
	"notes" text,
	"recorded_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "ai_fairness_tests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"use_case_id" uuid NOT NULL,
	"test_name" varchar(200) NOT NULL,
	"method" varchar(64) DEFAULT 'disparate_impact' NOT NULL,
	"result" varchar(32) DEFAULT 'pass' NOT NULL,
	"metrics" jsonb DEFAULT '{}'::jsonb,
	"remediation" text,
	"tested_at" timestamp with time zone DEFAULT now() NOT NULL,
	"tested_by_user_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "ai_model_versions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"use_case_id" uuid,
	"provider" varchar(64) NOT NULL,
	"model_id" varchar(120) NOT NULL,
	"version_label" varchar(64) DEFAULT 'v1' NOT NULL,
	"stage" varchar(32) DEFAULT 'dev' NOT NULL,
	"prompt_hash" varchar(64),
	"change_ticket" varchar(120),
	"challenger_of_id" uuid,
	"validation_notes" text,
	"promoted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "ai_incidents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"use_case_id" uuid,
	"title" varchar(300) NOT NULL,
	"severity" varchar(32) DEFAULT 'medium' NOT NULL,
	"status" varchar(32) DEFAULT 'open' NOT NULL,
	"category" varchar(64) DEFAULT 'output_harm' NOT NULL,
	"summary" text,
	"regulator_report_draft" text,
	"containment_actions" jsonb DEFAULT '[]'::jsonb,
	"opened_by_user_id" uuid,
	"closed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "ai_control_mappings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"control_key" varchar(120) NOT NULL,
	"title" varchar(300) NOT NULL,
	"regimes" jsonb DEFAULT '[]'::jsonb,
	"finpilot_capability" varchar(120),
	"status" varchar(32) DEFAULT 'implemented' NOT NULL,
	"evidence_path" varchar(300),
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "ai_rag_documents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"use_case_id" uuid,
	"title" varchar(300) NOT NULL,
	"content" text,
	"classification" varchar(64) DEFAULT 'internal' NOT NULL,
	"allowed_roles" jsonb DEFAULT '[]'::jsonb,
	"allowed_user_ids" jsonb DEFAULT '[]'::jsonb,
	"status" varchar(32) DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "ai_security_checks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"agent_run_id" uuid,
	"use_case_id" uuid,
	"check_type" varchar(64) NOT NULL,
	"severity" varchar(32) DEFAULT 'info' NOT NULL,
	"finding" text NOT NULL,
	"blocked" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "ai_shadow_tools" ADD CONSTRAINT "ai_shadow_tools_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "ai_vendors" ADD CONSTRAINT "ai_vendors_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "ai_datasets" ADD CONSTRAINT "ai_datasets_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "ai_lineage_events" ADD CONSTRAINT "ai_lineage_events_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "ai_drift_snapshots" ADD CONSTRAINT "ai_drift_snapshots_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "ai_fairness_tests" ADD CONSTRAINT "ai_fairness_tests_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "ai_model_versions" ADD CONSTRAINT "ai_model_versions_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "ai_incidents" ADD CONSTRAINT "ai_incidents_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "ai_control_mappings" ADD CONSTRAINT "ai_control_mappings_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "ai_rag_documents" ADD CONSTRAINT "ai_rag_documents_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "ai_security_checks" ADD CONSTRAINT "ai_security_checks_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "ai_shadow_tools_tenant_idx" ON "ai_shadow_tools" USING btree ("tenant_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "ai_vendors_tenant_idx" ON "ai_vendors" USING btree ("tenant_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "ai_datasets_tenant_idx" ON "ai_datasets" USING btree ("tenant_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "ai_lineage_tenant_idx" ON "ai_lineage_events" USING btree ("tenant_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "ai_drift_tenant_idx" ON "ai_drift_snapshots" USING btree ("tenant_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "ai_fairness_tenant_idx" ON "ai_fairness_tests" USING btree ("tenant_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "ai_model_versions_tenant_idx" ON "ai_model_versions" USING btree ("tenant_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "ai_incidents_tenant_idx" ON "ai_incidents" USING btree ("tenant_id");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "ai_control_mappings_tenant_key_uidx" ON "ai_control_mappings" USING btree ("tenant_id","control_key");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "ai_rag_documents_tenant_idx" ON "ai_rag_documents" USING btree ("tenant_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "ai_security_checks_tenant_idx" ON "ai_security_checks" USING btree ("tenant_id");
