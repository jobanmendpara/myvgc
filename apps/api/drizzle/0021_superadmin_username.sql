-- ADR 35: the unique constraint is on a column added here, so every row is NULL and the previous release, which never writes it, cannot break it.
ALTER TABLE "user" ADD COLUMN "username" text;--> statement-breakpoint
ALTER TABLE "user" ADD CONSTRAINT "user_username_unique" UNIQUE("username");