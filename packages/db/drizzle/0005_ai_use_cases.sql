CREATE TABLE "ai_use_cases" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"key" varchar(64) NOT NULL,
	"name" varchar(200) NOT NULL,
	"description" text,
	"intended_purpose" text,
	"risk_tier" varchar(32) DEFAULT 'limited' NOT NULL,
	"status" varchar(32) DEFAULT 'draft' NOT NULL,
	"owner_user_id" uuid,
	"challenger_user_id" uuid,
	"human_oversight" varchar(32) DEFAULT 'required' NOT NULL,
	"decision_binding" boolean DEFAULT false NOT NULL,
	"vendor_or_internal" varchar(32) DEFAULT 'internal' NOT NULL,
	"model_refs" jsonb DEFAULT '[]'::jsonb,
	"system_prompt_hash" varchar(64),
	"kill_switch_at" timestamp with time zone,
	"kill_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "ai_use_cases" ADD CONSTRAINT "ai_use_cases_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ai_use_cases" ADD CONSTRAINT "ai_use_cases_owner_user_id_users_id_fk" FOREIGN KEY ("owner_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ai_use_cases" ADD CONSTRAINT "ai_use_cases_challenger_user_id_users_id_fk" FOREIGN KEY ("challenger_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "ai_use_cases_tenant_key_uidx" ON "ai_use_cases" USING btree ("tenant_id","key");--> statement-breakpoint
CREATE INDEX "ai_use_cases_tenant_idx" ON "ai_use_cases" USING btree ("tenant_id");--> statement-breakpoint
CREATE INDEX "ai_use_cases_tenant_status_idx" ON "ai_use_cases" USING btree ("tenant_id","status");--> statement-breakpoint
CREATE INDEX "ai_use_cases_tenant_risk_idx" ON "ai_use_cases" USING btree ("tenant_id","risk_tier");
