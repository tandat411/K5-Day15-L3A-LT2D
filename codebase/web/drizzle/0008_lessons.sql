CREATE TYPE "public"."lesson_ai_status" AS ENUM('pending', 'done', 'failed', 'off');--> statement-breakpoint
CREATE TYPE "public"."lesson_source" AS ENUM('preclass', 'manual');--> statement-breakpoint
CREATE TABLE "lessons" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"source" "lesson_source" NOT NULL,
	"external_id" text NOT NULL,
	"title" text NOT NULL,
	"url" text,
	"content" text,
	"content_hash" text NOT NULL,
	"cohorts" text[] DEFAULT '{}'::text[] NOT NULL,
	"levels" text[] DEFAULT '{}'::text[] NOT NULL,
	"available_at" timestamp with time zone NOT NULL,
	"due_at" timestamp with time zone,
	"event_id" uuid,
	"version" integer DEFAULT 1 NOT NULL,
	"ai_status" "lesson_ai_status" DEFAULT 'pending' NOT NULL,
	"ai_summary" text,
	"ai_keywords" jsonb,
	"ai_searches" jsonb,
	"ai_model" text,
	"ai_at" timestamp with time zone,
	"ai_hidden" boolean DEFAULT false NOT NULL,
	"ai_reports" integer DEFAULT 0 NOT NULL,
	"hidden" boolean DEFAULT false NOT NULL,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "lessons" ADD CONSTRAINT "lessons_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lessons" ADD CONSTRAINT "lessons_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "lessons_source_external_uq" ON "lessons" USING btree ("source","external_id");--> statement-breakpoint
CREATE INDEX "lessons_available_idx" ON "lessons" USING btree ("available_at");