ALTER TABLE "gov_policies" ADD COLUMN IF NOT EXISTS "approved_by_user_id" uuid REFERENCES "users"("id");--> statement-breakpoint
ALTER TABLE "gov_policies" ADD COLUMN IF NOT EXISTS "approved_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "gov_policies" ADD COLUMN IF NOT EXISTS "approved_version" integer;--> statement-breakpoint
ALTER TABLE "gov_policies" ADD COLUMN IF NOT EXISTS "published_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "gov_policies" ADD COLUMN IF NOT EXISTS "published_version" integer;--> statement-breakpoint
ALTER TABLE "gov_recommendations" ADD COLUMN IF NOT EXISTS "decided_by_user_id" uuid REFERENCES "users"("id");--> statement-breakpoint
ALTER TABLE "gov_recommendations" ADD COLUMN IF NOT EXISTS "decided_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "gov_recommendations" ADD COLUMN IF NOT EXISTS "decision_note" text;--> statement-breakpoint
ALTER TABLE "gov_recommendations" ADD COLUMN IF NOT EXISTS "result_type" varchar(16);--> statement-breakpoint
ALTER TABLE "gov_recommendations" ADD COLUMN IF NOT EXISTS "result_id" uuid;
