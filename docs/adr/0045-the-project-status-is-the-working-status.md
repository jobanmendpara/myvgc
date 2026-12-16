# 45. The Project's Status is the working status

Date: 2026-12-11
Status: Superseded by ADR 48 (was: Accepted. Amends ADR 33).

## Context
ADR 33 took "Backlog, Todo, In progress, In review, Done, Not planned" to be GitHub's built-in issue statuses, and said an optional Project board with "Sync with issue status" on would let a dragged card change the real issue. In use there are two separate status fields:

- **The issue's own status**, the badge by the title, stored on the issue (`status` in the issues API). GitHub sets it: In review when a PR opens, Done when "Closes #N" merges, Not planned when the issue is closed that way. A new issue starts at Backlog.
- **The MyVGC Project's Status**, a single-select field of the Project. The Project's workflows set it ("Item added" puts an issue at To Do, for instance) and dragging a card sets it.

Nothing syncs them, so an issue can read Backlog on its page and To Do on the board (#721 did). The Project can't group or column by the issue's own status: its fields are Title, Assignees, Status, Labels, Linked pull requests, Milestone, Repository, Reviewers, Parent issue, Sub-issues progress, Created, Updated, Closed and Priority.

## Decision
- **The Project's Status is the source of truth for where an issue stands.** The maintainer reads and sets it on the board.
- **The issue's own status badge is not relied on while an issue is open.** The maintainer may set it to match the Project's Status, but nothing requires it, and no workflow or script mirrors one into the other.
- **The badge is still right for closing.** Closing an issue as completed or as not planned sets it, and `gh issue close <n> --reason "not planned"` stays the way to close as not planned.
- **Agents read the Project's Status**, not the badge, to tell whether an issue is Backlog, To Do or In progress.

## Consequences
- ADR 33's "Sync with issue status" line no longer holds. The board is how statuses are kept, and "Nothing depends on it" is no longer true.
- An open issue's badge may disagree with the board. That is expected, not a bug.
- If GitHub lets a Project group by the issue's own status, or syncs the two, this ADR can be replaced.
