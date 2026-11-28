ALTER TYPE "public"."file_purpose" ADD VALUE 'schedule_image';--> statement-breakpoint
CREATE TABLE "image_drafts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"image_file_id" uuid,
	"rows" jsonb NOT NULL,
	"columns" jsonb,
	"notes" text,
	"model" text,
	"import_ids" jsonb,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "image_drafts" ADD CONSTRAINT "image_drafts_image_file_id_files_id_fk" FOREIGN KEY ("image_file_id") REFERENCES "public"."files"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "image_drafts" ADD CONSTRAINT "image_drafts_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;