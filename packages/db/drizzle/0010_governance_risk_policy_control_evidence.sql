CREATE TABLE IF NOT EXISTS "gov_risks" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id"),
  "code" varchar(16) NOT NULL,
  "ai_system_id" uuid NOT NULL REFERENCES "ai_systems"("id"),
  "category" varchar(32) NOT NULL,
  "description" text NOT NULL,
  "likelihood" integer NOT NULL CHECK ("likelihood" BETWEEN 1 AND 5),
  "impact" integer NOT NULL CHECK ("impact" BETWEEN 1 AND 5),
  "control_effectiveness" varchar(16) DEFAULT 'none' NOT NULL,
  "existing_controls" text,
  "control_ids" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "owner_user_id" uuid REFERENCES "users"("id"),
  "mitigation" text,
  "status" varchar(16) DEFAULT 'open' NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "risk_scoring_configs" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id"),
  "config" jsonb NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "gov_policies" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id"),
  "type" varchar(32) NOT NULL,
  "title" varchar(200) NOT NULL,
  "sections" jsonb NOT NULL,
  "review_frequency" varchar(64) DEFAULT 'Annual' NOT NULL,
  "version" integer DEFAULT 1 NOT NULL,
  "status" varchar(16) DEFAULT 'draft' NOT NULL,
  "owner_user_id" uuid REFERENCES "users"("id"),
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "gov_policy_versions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id"),
  "policy_id" uuid NOT NULL REFERENCES "gov_policies"("id"),
  "version" integer NOT NULL,
  "snapshot" jsonb NOT NULL,
  "created_by_user_id" uuid REFERENCES "users"("id"),
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "gov_controls" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id"),
  "code" varchar(16) NOT NULL,
  "name" varchar(200) NOT NULL,
  "description" text,
  "objective" text,
  "mappings" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "ai_system_ids" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "status" varchar(24) DEFAULT 'not_started' NOT NULL,
  "owner_user_id" uuid REFERENCES "users"("id"),
  "evidence_requirements" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "testing_procedure" text,
  "last_reviewed_on" varchar(10),
  "next_review_on" varchar(10),
  "source_ref" varchar(128),
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "gov_evidence" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id"),
  "title" varchar(200) NOT NULL,
  "description" text,
  "evidence_date" varchar(10),
  "control_ids" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "owner_user_id" uuid REFERENCES "users"("id"),
  "status" varchar(16) DEFAULT 'submitted' NOT NULL,
  "reviewed_by_user_id" uuid REFERENCES "users"("id"),
  "current_version" integer DEFAULT 1 NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "gov_evidence_files" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id"),
  "evidence_id" uuid NOT NULL REFERENCES "gov_evidence"("id"),
  "version" integer NOT NULL,
  "file_name" varchar(200) NOT NULL,
  "content_type" varchar(128) NOT NULL,
  "size_bytes" integer NOT NULL,
  "sha256" varchar(64) NOT NULL,
  "storage_key" varchar(200) NOT NULL,
  "uploaded_by_user_id" uuid REFERENCES "users"("id"),
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "gov_risks_tenant_code_uidx" ON "gov_risks" ("tenant_id","code");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "risk_scoring_configs_tenant_uidx" ON "risk_scoring_configs" ("tenant_id");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "gov_policies_tenant_type_uidx" ON "gov_policies" ("tenant_id","type");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "gov_policy_versions_uidx" ON "gov_policy_versions" ("policy_id","version");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "gov_controls_tenant_code_uidx" ON "gov_controls" ("tenant_id","code");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "gov_controls_tenant_source_uidx" ON "gov_controls" ("tenant_id","source_ref");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "gov_evidence_tenant_idx" ON "gov_evidence" ("tenant_id","status");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "gov_evidence_files_uidx" ON "gov_evidence_files" ("evidence_id","version");
