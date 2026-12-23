CREATE TABLE IF NOT EXISTS "gov_assessments" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id"),
  "ai_system_id" uuid NOT NULL REFERENCES "ai_systems"("id"),
  "mode" varchar(16) NOT NULL,
  "model" varchar(120),
  "ai_error" varchar(200),
  "result" jsonb NOT NULL,
  "created_by_user_id" uuid REFERENCES "users"("id"),
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "gov_recommendations" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id"),
  "assessment_id" uuid NOT NULL REFERENCES "gov_assessments"("id"),
  "position" integer NOT NULL,
  "kind" varchar(16) NOT NULL,
  "title" text NOT NULL,
  "detail" text NOT NULL,
  "rationale" text NOT NULL,
  "refs" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "basis" varchar(8) NOT NULL,
  "payload" jsonb NOT NULL,
  "status" varchar(16) DEFAULT 'pending' NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "gov_assessments_tenant_idx" ON "gov_assessments" ("tenant_id","created_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "gov_recommendations_assessment_idx" ON "gov_recommendations" ("assessment_id","position");
