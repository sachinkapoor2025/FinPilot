CREATE TABLE IF NOT EXISTS "gov_agent_executions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id"),
  "agent_role" varchar(16) NOT NULL,
  "agent_name" varchar(80) NOT NULL,
  "mode" varchar(16) NOT NULL,
  "model" varchar(120),
  "assessment_id" uuid NOT NULL REFERENCES "gov_assessments"("id"),
  "input_snapshot" jsonb NOT NULL,
  "input_sha256" varchar(64) NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "gov_agent_executions_tenant_idx" ON "gov_agent_executions" ("tenant_id","created_at");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "gov_agent_messages" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id"),
  "execution_id" uuid NOT NULL REFERENCES "gov_agent_executions"("id"),
  "from_role" varchar(16) NOT NULL,
  "to_role" varchar(16) NOT NULL,
  "body" text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "gov_agent_messages_tenant_idx" ON "gov_agent_messages" ("tenant_id","created_at");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "gov_findings" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id"),
  "execution_id" uuid NOT NULL REFERENCES "gov_agent_executions"("id"),
  "subject_type" varchar(16) NOT NULL,
  "subject_id" uuid NOT NULL,
  "severity" varchar(16) NOT NULL,
  "title" varchar(200) NOT NULL,
  "detail" text NOT NULL,
  "status" varchar(24) DEFAULT 'open' NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "gov_findings_tenant_idx" ON "gov_findings" ("tenant_id","created_at");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "gov_control_evaluations" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id"),
  "execution_id" uuid NOT NULL REFERENCES "gov_agent_executions"("id"),
  "control_id" uuid NOT NULL REFERENCES "gov_controls"("id"),
  "outcome" varchar(32) NOT NULL,
  "reasoning" text NOT NULL,
  "evidence_ids" jsonb NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "gov_control_evaluations_tenant_idx" ON "gov_control_evaluations" ("tenant_id","created_at");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "gov_remediations" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id"),
  "finding_id" uuid NOT NULL REFERENCES "gov_findings"("id"),
  "proposal" text NOT NULL,
  "status" varchar(24) DEFAULT 'pending_approval' NOT NULL,
  "decided_by_user_id" uuid REFERENCES "users"("id"),
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "gov_remediations_tenant_idx" ON "gov_remediations" ("tenant_id","created_at");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "gov_verifications" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id"),
  "execution_id" uuid NOT NULL REFERENCES "gov_agent_executions"("id"),
  "finding_id" uuid NOT NULL REFERENCES "gov_findings"("id"),
  "outcome" varchar(16) NOT NULL,
  "reasoning" text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "gov_verifications_tenant_idx" ON "gov_verifications" ("tenant_id","created_at");
--> statement-breakpoint
CREATE OR REPLACE FUNCTION gov_reject_change() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION '% is append-only', TG_TABLE_NAME;
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
DROP TRIGGER IF EXISTS "gov_agent_executions_append_only" ON "gov_agent_executions";
--> statement-breakpoint
CREATE TRIGGER "gov_agent_executions_append_only" BEFORE UPDATE OR DELETE ON "gov_agent_executions" FOR EACH ROW EXECUTE FUNCTION gov_reject_change();
--> statement-breakpoint
DROP TRIGGER IF EXISTS "gov_agent_messages_append_only" ON "gov_agent_messages";
--> statement-breakpoint
CREATE TRIGGER "gov_agent_messages_append_only" BEFORE UPDATE OR DELETE ON "gov_agent_messages" FOR EACH ROW EXECUTE FUNCTION gov_reject_change();
--> statement-breakpoint
DROP TRIGGER IF EXISTS "gov_control_evaluations_append_only" ON "gov_control_evaluations";
--> statement-breakpoint
CREATE TRIGGER "gov_control_evaluations_append_only" BEFORE UPDATE OR DELETE ON "gov_control_evaluations" FOR EACH ROW EXECUTE FUNCTION gov_reject_change();
--> statement-breakpoint
DROP TRIGGER IF EXISTS "gov_verifications_append_only" ON "gov_verifications";
--> statement-breakpoint
CREATE TRIGGER "gov_verifications_append_only" BEFORE UPDATE OR DELETE ON "gov_verifications" FOR EACH ROW EXECUTE FUNCTION gov_reject_change();
