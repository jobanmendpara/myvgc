-- ADR 35: v0.3.34, the release that merged MYVGC-894, stopped declaring tournament.teamsheet_key, teamsheet_file_name,
-- teamsheet_size and teamsheet_uploaded_at, and the tournament_teamsheet_complete check. Merge this
-- only once that release is out.
ALTER TABLE "tournament" DROP CONSTRAINT "tournament_teamsheet_complete";--> statement-breakpoint
ALTER TABLE "tournament" DROP COLUMN "teamsheet_key";--> statement-breakpoint
ALTER TABLE "tournament" DROP COLUMN "teamsheet_file_name";--> statement-breakpoint
ALTER TABLE "tournament" DROP COLUMN "teamsheet_size";--> statement-breakpoint
ALTER TABLE "tournament" DROP COLUMN "teamsheet_uploaded_at";