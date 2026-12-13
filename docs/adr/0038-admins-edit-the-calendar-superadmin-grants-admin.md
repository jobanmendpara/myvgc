# 38. Admins edit the calendar; the Superadmin grants Admin

Date: 2026-12-02
Status: Accepted (DEV-439, first built in DEV-445). Amends ADR 5. Amended by ADR 44 (2026-12-11, #749): an Admin may also read the Admin page's read-only Game data section. Corrected 2026-12-12 (#721): the Superadmin's password is created and reset by the `superadmin` command, and changed in Settings once signed in, not "set like any other User's".

## Context
ADR 5 makes the first account on an install its admin, stored as `role = 'admin'` by Better Auth's admin plugin. That plugin opens 15 endpoints under `/api/auth/admin/*` to anyone with the role: setting any User's role or password, editing, deleting, banning and impersonating Users (DEV-436). Nothing in MyVGC used them, yet every install's first account could reach them over HTTP.

The Admin page (DEV-441) lets someone change the install's calendar of Regulations and Seasons. That needs a role that means exactly "may change the calendar", and an account that hands the role out, on hosted and self-hosted installs alike.

## Decision
- **The role means one thing.** A User's `role` is `admin` or `user`. An **Admin** may change the install's calendar on the Admin page, and nothing more. Users can't set their own role.
- **Our own routes check it.** The admin plugin stays only for its `role` column and its banned-User check. Every one of its endpoints is in Better Auth's `disabledPaths`, so `/api/auth/admin/*` answers 404 even to an Admin, and the web app has no admin client. Hono middleware in `apps/api/src/roles.ts` guards our own routes: `requireAdmin` lets in an Admin or the Superadmin, `requireSuperadmin` only the Superadmin, and both answer 403 to anyone else.
- **The Superadmin grants Admin.** The **Superadmin** is the one account with the username `superadmin`, recognised by that username alone. It may do whatever an Admin may, and it alone grants and revokes the Admin role. It is set up by a command run in the container, never through the environment. The command creates its password and resets it when forgotten, logging the Superadmin out everywhere; once signed in, the Superadmin changes it in Settings like any User (DEV-446).
- **ADR 5's first account stays an Admin.** The first account on an install still becomes an Admin. The check counts only Users other than the Superadmin, so creating the Superadmin on an empty install leaves the first-account Admin to the first real sign-up. Existing `admin` rows keep the role, with no migration; their meaning narrows to "may change the calendar".
- **Password resets by an admin stay unbuilt.** ADR 7's admin password reset from a screen is not part of this. The Superadmin command resets only the Superadmin's own password.

## Consequences
- The plugin's endpoints can't be used to take over accounts, whoever holds the role.
- Every check on the role is ours and tested through `app.request()` (ADR 13). A new route that needs the role goes behind `requireAdmin` or `requireSuperadmin`.
- The session the web app reads carries `role` (and `username` once the Superadmin lands), so the web app can show the Admin page to those who may use it. The API still checks on every request.
- A Better Auth upgrade that adds admin endpoints closes them too, since the closed paths are read from the plugin itself.
- The Data export (ADR 23) doesn't change: a role and a username are account data it already leaves out.
