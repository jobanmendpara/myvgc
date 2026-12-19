# 49. Uploaded Teamsheets are read, not stored

Date: 2026-12-19
Status: Accepted. Supersedes ADR 27. Amends ADR 6 (uploads are no longer kept as attachments) and ADR 24 (the stored-attachment reader goes).

## Context
ADR 27 keeps an uploaded Teamsheet PDF exactly as sent, behind a `FileStorage` interface with a disk driver and an S3-compatible driver. That broke two things ADR 15 and ADR 24 had held: `pg_dump` no longer backs up everything, and the hosted service needs a bucket, its credentials, a start-up check and a storage-quota question (MYVGC-146). The file also duplicates what MyVGC already keeps. A Tournament holds a Team snapshot (ADR 9), and ADR 25 regenerates a Teamsheet from it on demand. Nobody has a stored attachment yet.

## Decision
**MyVGC stores no file a User uploads.** Beyond Postgres and the bundled template (ADR 18), nothing is kept. A Teamsheet is read into data and the file is thrown away. Download is the existing export of the Tournament's Team snapshot.

- **Upload reads the file** with the reader of ADR 24 and discards it. A file that isn't a recognised Teamsheet is refused, as it is for reading a Team. Scans, photos and other producers' layouts are no longer kept as "reference".
- **The read is compared with the Tournament's Team snapshot**, not with the live Team, which may have changed since. The snapshot is what the Tournament records and what a download prints.
- **"The same" means the same Pokémon builds**: species and form, ability, held item, moves, Stat Alignment and Stat values, with the builds in any order. The builds are compared by Stat value, so Stat Points that give the same Stat values count as equal. The Team name, the Replica Team ID, nicknames and genders (a Teamsheet doesn't carry them) and order don't count. Two further rules decide when a read is never "the same", so the User reviews a draft instead:
  - **A read that carries any of the reader's flags is never "the same"**, so a doubt can't hide inside a "same" answer.
  - **A sheet with only the opponents page filled in is never "the same"**. It has no Stat values, so the sheet can't show whether Stat Points or Stat Alignment match.
- **Same: nothing happens.** The User is told the sheet matches the Team on the Tournament.
- **Different, or no Team linked: a draft opens in the Team builder** with its flags, as ADR 24 requires, and saving it creates a new Team and links it to the Tournament, which replaces the snapshot with a copy of it (ADR 9). A blank name becomes "<Tournament name> Team". Cancelling leaves the Tournament as it was. The previous Team stays among the User's Teams, and Rounds already recorded are untouched.
- **Download is the Team snapshot's export** (ADR 20, ADR 25), not the file that was uploaded. Anything the reader doesn't model is gone: a field edited on one page only, a scan, another producer's look. Player details and Date of Birth come from the User's current Account settings at download time (ADR 26), so changing them changes later downloads.
- **There is no delete.** Nothing is stored. A Tournament's Team is changed or removed as it is today.
- **The file storage goes.** That is the `FileStorage` interface, its disk and S3 drivers, `UPLOADS_DIR`, the `uploads` volume, the `S3_*` settings, the bucket check at start-up, the Teamsheet routes' `GET`, `PUT` and `DELETE`, and the four `teamsheet_*` columns on Tournaments with their constraint. ADR 35 keeps the previous release working during an upgrade, so this takes two releases after the one that stopped using them: the first stops declaring the columns in `schema.ts` (MYVGC-894), and a migration drops them in the second (MYVGC-879).
- **Out of scope**: the Round form's "Read their Teamsheet", reading Teams from screenshots, and exporting a Team.

## Options rejected
- **Keep storing the PDF.** It preserves scans and what was submitted, at the price of a second store to back up, a bucket to run and a quota to decide. The snapshot already regenerates the sheet.
- **Store the sheet as its own record beside the snapshot.** It keeps the User's sheet apart from their Team, but it is a third copy of the same builds and needs its own export path.
- **Write the read into the Team snapshot directly.** A misread would change a Tournament silently, with no review.
- **Store the raw `f0` to `f150` field values.** They are teamsheet.gg's meaningless names (ADR 24), so a layout change would break old data.

## Consequences
- `pg_dump` backs up everything again, and self-hosting needs no configuration beyond the database. The README's `tar` backup of `uploads` goes.
- MyVGC no longer holds a User's Date of Birth in a stored file, which removes the departure from ADR 20 that ADR 27 had accepted.
- A User who wants the original file back must keep it themselves. A User who relied on keeping a scan loses that.
- No release has stored an attachment, so the later migration drops the columns with nothing to save. Until it ships, the columns stay in the database, unused and undeclared, and the migration test lists them as leftovers.
- MYVGC-157 (move attachments between disk and S3), MYVGC-156 (check the file name before opening the stored file) and MYVGC-146 (a storage quota) become Not planned.
- ADR 17's online-only list changes: the Teamsheet attachment leaves it, and reading a Teamsheet joins reading a Team from files.
