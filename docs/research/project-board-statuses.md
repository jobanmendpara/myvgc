# Can a GitHub Project board show the built-in issue statuses?

Checked 2026-11-28 for issue #520 (map #504, "move off Linear before 2026-12-23"). It follows the decision in #508: work is tracked in GitHub Issues with the built-in issue statuses. A Project (v2) board is optional and only for the maintainer. Its own automations keep it up to date, and the Factory's GitHub App never touches it. The repo `jobanmendpara/myvgc` is public and owned by a personal account on GitHub Free.

Sources are GitHub's docs, its changelog, community discussions and the live GraphQL schema. "Probed" means a read-only `gh api graphql` introspection call on 2026-11-28. No Project, issue or setting was created or changed.

## Short answer

**Yes, through the Project's own Status field, not as a separate field.** A Project has a setting called **Sync with issue status**. It is off by default. When it is on, GitHub keeps each item's Status in step with its issue's status, in both directions, matching options by name. The Project must be owned by the same account as the repo, and a user-owned Project on this account qualifies. Everything involved is free.

So the board needs no Actions and no token. It follows the Factory's status changes without the App ever touching the Project. A simpler option needs no Project at all: a **repository board**, a saved view of the repo's issues in board layout, grouped by status (in preview).

## What the Project can and can't show

| Question | Answer | Source |
|---|---|---|
| Is there a Project field type for issue status? | **No.** `ProjectV2FieldType` has `ISSUE_TYPE`, `PARENT_ISSUE`, `SUB_ISSUES_PROGRESS`, `LABELS`, `LINKED_PULL_REQUESTS` and others, but no issue-status type. Issue fields (`ProjectV2ItemIssueFieldValue`, `createProjectV2IssueField`) can show in a Project, but issue status isn't an issue field. | Probed: `__type(name:"ProjectV2FieldType")`, mutation list |
| Can the Project's **Status** field mirror issue status? | **Yes, with sync on.** "When status sync is enabled for a project, GitHub keeps an issue's status and the Status field of its project items in sync." | [About issue statuses: syncing with projects](https://docs.github.com/en/issues/tracking-your-work-with-issues/learning-about-issues/about-issue-statuses#syncing-statuses-with-projects) |
| Does it work for a personal account? | **Yes.** "The project must be owned by the same organization or personal account as the issue's repository. Projects owned by other accounts aren't affected." | same |
| How are options matched? | **By name.** "Names match regardless of case, extra spaces, and emoji, so a new project's In Progress option matches In progress. If no option matches, the item's Status doesn't change." | same |
| Does it work in both directions? | **Yes.** "Moving an issue's item to a Status option with the same name as a status sets the issue's status, which can close or reopen the issue." The exception is **Duplicate**: it never changes the issue's status, because closing as a duplicate needs the issue it duplicates. "If you can't set the issue's status, the item moves back to the option that matches it." | same |
| Is it on by default? | **No.** "Sync is off by default for existing and new projects that don't have a saved setting." It's turned on under the Project's settings, **Statuses → Sync with issue status**, or from the Status field's settings. Anyone with write access to the Project can change it. | same; [Using the built-in automations](https://docs.github.com/en/issues/planning-and-tracking-with-projects/automating-your-project/using-the-built-in-automations) |
| Does turning it on backfill existing items? | **No.** "When you turn the sync on, items don't change right away." An item syncs the next time its issue's status changes, the item is moved, or a built-in workflow sets Status. | [Using the built-in automations](https://docs.github.com/en/issues/planning-and-tracking-with-projects/automating-your-project/using-the-built-in-automations) |
| Can the App's own status changes reach the board? | **Yes, indirectly.** The Factory sets the *issue's* status (`setIssueStatus` / REST `status`), and GitHub's sync moves the item. Community users report the timeline actor for these changes as `github-project-automation`, not the person who made the change. The App needs no Project permission, which it couldn't get on a personal account anyway (see the [earlier GitHub research](https://github.com/jobanmendpara/myvgc/blob/research/github-issues-fit/docs/research/github-issues-fit.md)). | [community #212171](https://github.com/orgs/community/discussions/212171) (kjorup's report); the docs say nothing about the actor |
| Is it preview? | **Yes.** "Issue statuses are in public preview and subject to change." | [About issue statuses](https://docs.github.com/en/issues/tracking-your-work-with-issues/learning-about-issues/about-issue-statuses); [changelog 2026-11-23](https://github.blog/changelog/2026-11-23-issue-statuses-and-repository-boards-are-in-public-preview/) |

The board's Status options need these names: **Backlog, Todo, In progress, In review, Done, Not planned**, plus Duplicate if wanted. A new Project's default options are Todo, In Progress and Done, so Backlog, In review and Not planned have to be added by hand. Any option without a matching name is ignored by the sync.

## The built-in automations

None of these cost anything. They are configured under the Project's **Workflows** menu.

| Workflow | What it does | Notes | Source |
|---|---|---|---|
| Item closed | Sets Status when an issue or PR closes (default: Done). **On by default.** | With sync on, it sets the option matching the issue's status, so an issue closed as not planned lands in Not planned. | [Built-in automations](https://docs.github.com/en/issues/planning-and-tracking-with-projects/automating-your-project/using-the-built-in-automations); [About issue statuses](https://docs.github.com/en/issues/tracking-your-work-with-issues/learning-about-issues/about-issue-statuses#syncing-statuses-with-projects) |
| Pull request merged | Sets a PR item's Status to Done. **On by default.** | Only matters if PRs are added to the board. | [Built-in automations](https://docs.github.com/en/issues/planning-and-tracking-with-projects/automating-your-project/using-the-built-in-automations) |
| Item added to project | Sets Status when an item is added (for example, Todo). | With sync on, it uses the issue's status instead. If it's turned off, "issues added to the project without a Status don't get one" until the issue's status next changes. | [About issue statuses](https://docs.github.com/en/issues/tracking-your-work-with-issues/learning-about-issues/about-issue-statuses#syncing-statuses-with-projects) |
| Item reopened, Pull request linked to issue | Set Status on reopen or when a PR links. | With sync on, they also use the matching issue status. | same |
| Auto-close issue | Closes the issue when its item's Status changes to a chosen option. | Not needed with sync on, since sync already closes the issue for Done and Not planned. Keep it off to avoid two rules doing the same thing. | [Built-in automations](https://docs.github.com/en/issues/planning-and-tracking-with-projects/automating-your-project/using-the-built-in-automations) |
| **Auto-add** | Adds items from one repo that match a filter (`is:`, `label:`, `reason:`, `assignee:`, `no:`, each negatable except `no:`). | "The workflow will add items when created or updated if the item matches your filter"; "existing items matching your criteria will not be added." **GitHub Free allows 1 auto-add workflow** (Pro and Team 5, Enterprise 20). One is enough for one repo. | [Adding items automatically](https://docs.github.com/en/issues/planning-and-tracking-with-projects/automating-your-project/adding-items-automatically) |
| **Auto-archive** | Archives items that match `is:`, `reason:` and `updated:` filters (for example, `is:issue is:closed updated:<@today-1m`). | It acts on existing matching items too. Archived items keep their field data. A Project holds at most 50,000 items, archive included. | [Archiving items automatically](https://docs.github.com/en/issues/planning-and-tracking-with-projects/automating-your-project/archiving-items-automatically) |

Issue statuses also change on their own, and with sync on the board follows. Linking a draft PR moves an issue to In progress. Linking a ready PR, or marking a linked draft ready, moves it to In review. Assigning a person moves it to Todo. These changes "only move an issue forward from an earlier status, and never close or reopen it." The one exception: In review goes back to In progress when the issue's last ready PR leaves review. ([About issue statuses](https://docs.github.com/en/issues/tracking-your-work-with-issues/learning-about-issues/about-issue-statuses))

## What a maintainer-only board looks like

A user-owned Project, linked to `jobanmendpara/myvgc`, set up once by hand:

1. **Status** options renamed or added to match the issue statuses: Backlog, Todo, In progress, In review, Done, Not planned.
2. **Sync with issue status** turned on.
3. **Auto-add**: `is:issue` from this repo, so every new or updated issue joins. Turn it on **before** the open issues move from Linear. Auto-add skips existing issues, so issues created afterwards are picked up as they're made. Issues that already exist need a one-time bulk add from the Project's "Add item" search, or they join the next time they're updated.
4. **Item closed** and **Item added to project** left on, since sync makes them follow the issue's status. **Auto-close issue** left off.
5. **Auto-archive**: `is:closed updated:<@today-2w` or similar, so Done and Not planned stay short.
6. A board view grouped by Status. Optional extra views can group by Parent issue (for maps and specs), Labels (`ready-for-agent` and `needs-human`) or Issue type.

After that, the only ongoing writes come from the maintainer, when he drags a card, and from GitHub's own automations. Dragging a card **changes the real issue status**. Dragging to Done or Not planned closes the issue, so the board is a second way to drive the same state the Factory reads. If that's unwanted, turn the sync off and let the board keep its own Status, set by Item closed and Pull request merged.

**Cost: $0.** Projects, built-in workflows, one auto-add workflow and repository boards are all on GitHub Free. Nothing here uses Actions minutes or a stored token.

### The simpler option: a repository board, no Project

The 2026-11-23 preview added a **board layout to repository saved views**. It groups the repo's issues by status, and dragging a card between columns changes the issue's status. It needs no Project, no sync setting and no auto-add, because it *is* the repo's issues. Its limits today: the seven status columns are fixed, and there are no auto-archive or Project-style fields. Staff replied "I'll provide an update when we have this support!" to a request for configurable columns. ([changelog 2026-11-23](https://github.blog/changelog/2026-11-23-issue-statuses-and-repository-boards-are-in-public-preview/); [community #212171](https://github.com/orgs/community/discussions/212171))

## Risks

1. **It's all preview.** Statuses, sync and repository boards are "subject to change". The 2026-11-23 community post still listed "Projects integration … not kept in sync" as a limitation. A staff reply on Nov 19 said a name-matching sync was being built, and the docs now describe it. The docs are newer than the post, so they're taken as current. ([community #212171](https://github.com/orgs/community/discussions/212171))
2. **Sync behaviour has been rough.** Users report that the sync has moved items backwards: assigning someone moved an item from Testing to Todo. It has overridden their "Item closed" workflows, and with several Projects a change in one reached all of them. One user said the toggle "does not really turn syncing off". These are user reports, not staff statements. With a single board and statuses we want mirrored anyway, they matter little. ([community #212171](https://github.com/orgs/community/discussions/212171); [community #213877](https://github.com/orgs/community/discussions/213877))
3. **If statuses fall back to labels** (#508's fallback), the sync has nothing to follow. The board would then need its own Status, driven by Item closed and Pull request merged, plus label filters in views. Moving cards by label needs Actions and a classic PAT with `project` scope, which #508 ruled out for the App but is still $0 for the maintainer.
4. **Webhooks and Actions for statuses** now exist (`issues` event, `status_changed` action) but are preview too. Nothing above needs them. ([Issue status webhooks and workflows](https://docs.github.com/en/issues/tracking-your-work-with-issues/using-issues/issue-status-webhooks-and-workflows))
