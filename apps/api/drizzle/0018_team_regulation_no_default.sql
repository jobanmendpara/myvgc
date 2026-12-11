-- ADR 35: the previous release (v0.3.1) names a Regulation in every Team insert, so it never relied on this default.
ALTER TABLE "team" ALTER COLUMN "regulation" DROP DEFAULT;