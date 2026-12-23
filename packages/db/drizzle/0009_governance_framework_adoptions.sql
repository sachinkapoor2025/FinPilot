CREATE TABLE IF NOT EXISTS "framework_adoptions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id"),
  "framework_key" varchar(64) NOT NULL,
  "framework_id" varchar(96) NOT NULL,
  "applicability_note" text,
  "adopted_by_user_id" uuid REFERENCES "users"("id"),
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "framework_adoptions_tenant_key_uidx" ON "framework_adoptions" ("tenant_id","framework_key");
