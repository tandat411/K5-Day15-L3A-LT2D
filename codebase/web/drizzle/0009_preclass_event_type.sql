-- "Học trước" (pre-class lessons) calendar type, also created by the seed for fresh databases.
INSERT INTO "event_types" ("key", "label", "color") VALUES ('preclass', 'Học trước', '#E7F3F5') ON CONFLICT ("key") DO NOTHING;
