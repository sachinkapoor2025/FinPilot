CREATE TABLE IF NOT EXISTS "org_profiles" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id"),
  "industry" varchar(120),
  "size_band" varchar(32),
  "operating_regions" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "jurisdictions" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "description" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "org_profiles_tenant_uidx" ON "org_profiles" ("tenant_id");--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "ai_systems" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id"),
  "name" varchar(200) NOT NULL,
  "description" text,
  "business_purpose" text,
  "owner_user_id" uuid REFERENCES "users"("id"),
  "department" varchar(200),
  "model_provider" varchar(120),
  "model_name" varchar(200),
  "model_version" varchar(120),
  "deployment_type" varchar(32) DEFAULT 'unknown' NOT NULL,
  "data_sources" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "personal_data_usage" varchar(32) DEFAULT 'unknown' NOT NULL,
  "personal_data_details" text,
  "external_integrations" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "user_groups" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "geographies" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "business_impact" varchar(32) DEFAULT 'unknown' NOT NULL,
  "human_oversight" text,
  "lifecycle_status" varchar(32) DEFAULT 'planned' NOT NULL,
  "use_case_id" uuid REFERENCES "ai_use_cases"("id"),
  "created_by_user_id" uuid REFERENCES "users"("id"),
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "ai_systems_tenant_updated_idx" ON "ai_systems" ("tenant_id","updated_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "ai_systems_tenant_lifecycle_idx" ON "ai_systems" ("tenant_id","lifecycle_status");
