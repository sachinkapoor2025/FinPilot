ALTER TABLE "gov_policies" ADD COLUMN IF NOT EXISTS "submitted_by_user_id" uuid REFERENCES "users"("id");
