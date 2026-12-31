# UAT sign-off checklist

Added 2026-12-26 (MYVGC-904), and amended the same day for Hotfixes (MYVGC-921, `jobanmendpara/myvgc@c51c6cd`). As of 2026-12-28 (`jobanmendpara/myvgc@f52838a`) the workflow it describes is `.github/workflows/promote.yml`, which runs each attempt through `promote-attempt.yml`; see [shipping flow](shipping-flow.md) for the checks the workflow makes itself.

For the maintainer. Run it on [UAT](https://uat.myvgc.app) before a Promotion. Starting **"Promote UAT version to PROD"** ([workflow](https://github.com/jobanmendpara/myvgc/actions/workflows/promote.yml)) with the Release version is the sign-off (ADR 50). A bot Release with only bot Releases before it promotes itself and needs no checklist (MYVGC-900; the conditions are in [shipping flow](shipping-flow.md)).

The workflow already refuses a Release that UAT isn't running, that isn't healthy or that failed the smoke test, so this list only covers what those can't see.

## Before you start

- **New version**: the Release version UAT shows in Settings, such as `0.4.9`.
- **Production's version**: the one [Production](https://myvgc.app) shows in Settings.
- **What changed**: everything between the two, since a Promotion carries every Release in between: `https://github.com/jobanmendpara/myvgc/compare/v<production>...v<new>`.

## Release

- [ ] Settings shows the new version, and the Environment name once UAT has one (`MYVGC_ENVIRONMENT`).
- [ ] Log out, then log in with your own account. Your data from before is still there.
- [ ] Open each screen the Release changed and use the change, on a phone and on a desktop.
- [ ] If it changes how a Team is read from images, read one. The smoke test doesn't, and UAT has its own `ANTHROPIC_API_KEY`.
- [ ] If it changes anything in `apps/api/drizzle/`: open data that existed before the Release on the screens that use the changed tables, then edit and save it.
- [ ] If it changes anything in `apps/api/drizzle/`: take a fresh backup of Production's database, and tick **backup taken** when you start the workflow.

Then start "Promote UAT version to PROD" with the new version, without the `v`. If another merge has reached UAT in the meantime, the workflow refuses the older version: check the newer one instead.

A Release that fails any line is not promoted. The fix is a new Release.

## Hotfix

Check these, then start "Promote UAT version to PROD" with the Hotfix version, such as `0.4.7-hotfix.1`. The workflow refuses a Hotfix that isn't built on the Release Production runs. Merge the Hotfix's PR into `main` before promoting a later Release: the workflow doesn't refuse a Release that lacks the fix.

- [ ] Settings shows the Hotfix version, such as `0.4.7-hotfix.1`, and the Environment name once UAT has one.
- [ ] Log in with your own account.
- [ ] The fault is gone, and the screen it was on still works.
- [ ] A Hotfix shouldn't add a migration ([why](hotfix.md#branch)). If you allowed one anyway, run both migration lines above.

Related: [shipping flow](shipping-flow.md), [restoring a backup](restoring-a-backup.md) (the backup the checklist asks for before a migration Release).
