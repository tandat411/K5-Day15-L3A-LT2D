ALTER TABLE "users" ADD COLUMN "student_code" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "cohort" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "level" text;--> statement-breakpoint
CREATE INDEX "users_cohort_level_idx" ON "users" USING btree ("cohort","level");--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_student_code_unique" UNIQUE("student_code");