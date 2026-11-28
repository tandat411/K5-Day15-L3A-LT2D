-- Pre-class lessons have no deadline: the old due_at was really the scheduled study time.
UPDATE "lessons" SET "starts_at" = "due_at" WHERE "starts_at" IS NULL AND "due_at" IS NOT NULL;
