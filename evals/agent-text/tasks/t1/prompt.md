Work on Linear issue DEV-461, "Filter the Admin page's Users list to Admins":

> From 2026-12-02 (DEV-449, PR #720, `a68bb59`) the Superadmin's Users section lists Users by email, 50 at a time, with "Show more Users". On an install with many Users, the Superadmin can't see who is an Admin without scrolling. Add an "Admins only" filter, backed by a `role` query parameter on `GET /api/admin/users`, so revoking is quick.
>
> Related to DEV-449.
