# Rebuilding UAT

How to wipe UAT and rebuild it from empty (MYVGC-908). UAT's data is disposable (ADR 50). **Production is never wiped, and nothing is ever copied from it into UAT.**

As of 2026-12-31 (`jobanmendpara/myvgc@a755fe1`). Allow for the loss of every UAT account and its data, including any made by hand, such as a demo User.

## Why the order matters

The first account on an install becomes an Admin (ADR 38). The smoke test runs after every UAT deploy, and on an empty install its own Admin, whose password is in this public repo, would be that first account. So create your account before any smoke run. The Superadmin never counts as the first account.

## Before you start

- Check that no Release or "Deploy UAT" run is in progress, and merge nothing until step 5 is done, because either one starts the smoke test.
- In Coolify, open project `MyVGC`, environment **`uat`**. Its database and Production's are both named `database`, so check the environment before you run anything.

## Steps

1. Stop the UAT application.
2. In the UAT database's terminal in Coolify, drop the database and create it again, empty:

   ```sh
   dropdb --force -U "$POSTGRES_USER" "$POSTGRES_DB" && createdb -U "$POSTGRES_USER" "$POSTGRES_DB"
   ```

3. Start the UAT application. Its migrations run on start-up. Wait until <https://uat.myvgc.app/api/health> reports `ok`. Its variables don't change, and `ALLOW_SIGNUPS` stays `true`, which the smoke test needs.
4. **Sign up with your own account** at <https://uat.myvgc.app/signup>. It is now the Admin.
5. In the UAT application's terminal, set up the Superadmin and type its new password:

   ```sh
   node /app/apps/api/dist/superadmin.js
   ```

6. From a checkout of the Release UAT runs, load the seed, with a password of at least 12 characters that isn't the preview one:

   ```sh
   UAT_SEED_PASSWORD='<password>' pnpm --filter @myvgc/api seed:uat https://uat.myvgc.app
   ```

## Check it

- Your account has the Admin page.
- `preview@example.com` logs in with the seed password and has Teams and a Tournament.
- Run "Deploy UAT" by hand with the version box empty. It redeploys and runs the smoke test. The smoke test's Admin step is skipped on a rebuilt UAT, because its account isn't an Admin there.

## If another account got in first

Log in as `superadmin`, and on the Admin page grant your account Admin and revoke it from the other one.

## The seed

`apps/api/scripts/seed-uat.ts` sends the data `pnpm preview` seeds through UAT's public API. It signs up `preview@example.com`, which holds the data, and `plain@example.com`; neither is an Admin when your account came first. It runs once per rebuild. `apps/api/test/seed-uat.test.ts` runs it against a fresh database, on an empty install and after another account.

Related: [preview](preview.md), [UAT sign-off checklist](uat-checklist.md), [restoring a backup](restoring-a-backup.md).
