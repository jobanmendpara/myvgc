-- The calendar moves into the database (ADR 39). Safe under ADR 35: enum to text widens the
-- columns, the previous release only writes Regulations seeded below, and Drizzle never names the
-- `regulation` enum type in its queries, so dropping it can't break them. The enum goes before
-- the `regulation` table is made, since a table's row type takes its name.
ALTER TABLE "team" ALTER COLUMN "regulation" SET DATA TYPE text USING "regulation"::text;--> statement-breakpoint
ALTER TABLE "tournament" ALTER COLUMN "regulation" SET DATA TYPE text USING "regulation"::text;--> statement-breakpoint
ALTER TABLE "tournament" ALTER COLUMN "team_regulation" SET DATA TYPE text USING "team_regulation"::text;--> statement-breakpoint
DROP TYPE "public"."regulation";--> statement-breakpoint
CREATE TABLE "regulation" (
	"name" text PRIMARY KEY NOT NULL,
	"start" date NOT NULL,
	"end" date
);
--> statement-breakpoint
CREATE TABLE "season" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"start" date NOT NULL,
	"end" date,
	"partial" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
-- A data migration that only fills blanks (DEV-433): it adds what is missing and sets an end only
-- where none is set, so it never overwrites an Admin's edit. Later releases copy this pattern.
INSERT INTO "regulation" ("name", "start", "end") VALUES
	('M-A', '2026-04-08', '2026-06-16'),
	('M-B', '2026-06-17', '2026-09-08'),
	('M-C', '2026-09-09', '2026-12-01'),
	('M-D', '2026-12-02', '2027-03-02')
ON CONFLICT ("name") DO NOTHING;
--> statement-breakpoint
UPDATE "regulation" SET "end" = "shipped"."end"::date
FROM (VALUES
	('M-A', '2026-06-16'),
	('M-B', '2026-09-08'),
	('M-C', '2026-12-01'),
	('M-D', '2027-03-02')
) AS "shipped" ("name", "end")
WHERE "regulation"."name" = "shipped"."name" AND "regulation"."end" IS NULL;
--> statement-breakpoint
INSERT INTO "season" ("id", "name", "start", "end", "partial") VALUES
	('2026', '2026 Season', '2026-04-08', '2026-08-30', true),
	('2027', '2027 Season', '2026-08-31', NULL, false)
ON CONFLICT ("id") DO NOTHING;
--> statement-breakpoint
UPDATE "season" SET "end" = "shipped"."end"::date
FROM (VALUES
	('2026', '2026-08-30')
) AS "shipped" ("id", "end")
WHERE "season"."id" = "shipped"."id" AND "season"."end" IS NULL;
--> statement-breakpoint
ALTER TABLE "team" ADD CONSTRAINT "team_regulation_regulation_name_fk" FOREIGN KEY ("regulation") REFERENCES "public"."regulation"("name") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "tournament" ADD CONSTRAINT "tournament_regulation_regulation_name_fk" FOREIGN KEY ("regulation") REFERENCES "public"."regulation"("name") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "tournament" ADD CONSTRAINT "tournament_team_regulation_regulation_name_fk" FOREIGN KEY ("team_regulation") REFERENCES "public"."regulation"("name") ON DELETE restrict ON UPDATE cascade;
