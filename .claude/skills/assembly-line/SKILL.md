---
name: assembly-line
description: Take one GitHub issue from its number to reviewed, committed code on a branch, then walk the maintainer through the result. UI work is prototyped with impeccable and prototype and approved by the maintainer first; everything else is built with implement; the whole change is tested and reviewed against the ticket's acceptance criteria, and UI work gets an impeccable polish pass after acceptance, which is re-checked.
disable-model-invocation: true
---

Run one ticket through five stations: **intake, UI gate, build, verify, walkthrough**. The ticket arrives as an issue number (such as `#31`) from a wayfinder or to-tickets session. The maintainer is the gate at two stations: they approve every UI prototype, and they admit or dismiss review findings.

One run handles one ticket. It never picks the next ticket, so a frontier walker can call it once per ticket, and a person can call it by hand. It stops at the walkthrough: opening the PR and merging follow CLAUDE.md's Shipping section, when the maintainer asks.

Every subagent starts with a fresh context window and gets **context pointers**, not summaries: the ticket ID, the spec ID, the branch, the approved variant. Don't restate what a pointer already carries.

## Models

Doing is cheaper than judging, so the stations that make things run on Sonnet and the stations that judge them run on Opus. Set both on every Agent call, and pass the same pair to the subagents that a station's skills start (plan-critic, code-review, fix-review), so one station never runs on another's model.

| Station | Model | Effort |
| --- | --- | --- |
| 1 Intake, 2 UI gate, 3 Build | Sonnet 5.5 (`sonnet`) | high |
| 4 Verify (code-review, fix-review and the polish re-check), 5 Walkthrough | Opus 5.5 (`opus`) | medium |
| 4 Polish subagent (step 4 of Verify) | Sonnet 5.5 (`sonnet`) | high |

Polish makes things, so it runs on Sonnet even though it sits inside station 4. The re-check after it judges, so that runs on Opus.

You, the session that called this skill, only route work and talk to the maintainer. A gate that needs the maintainer (UI approval, admitting findings) happens in your conversation, never inside a subagent, which can't ask them anything.

## Dry run

When the maintainer asks for a dry run, every station runs as written except the GitHub writes (assigning, the status move, comments) and the commit of the prototype branch. Intake counts as done once the maintainer has approved the criteria, even though the claim and the plan note were skipped. Record each skipped write in the walkthrough under "Decisions and open items", with the text it would have posted, and list every place the skill's text didn't fit the ticket.

## Status moves

The board is the MyVGC Project (number 4, owner `jobanmendpara`), and its Status field is what the maintainer reads to see where a ticket stands. This skill moves a ticket to **In progress** when it claims it, and nothing else: GitHub moves it to In review when the PR opens and to Done when "Closes #N" merges (`docs/agents/issue-tracker.md`), and the run stops before the PR, so setting those by hand would be wrong or get overwritten.

Move forward only. Read the current status with `gh issue view <n> --json projectItems --jq '.projectItems[0].status.name'`. Backlog and To Do move to In progress. In progress, In review, Done and Not planned stay as they are, because a ticket someone already moved on (or finished) shouldn't be pulled back by a re-run. An issue with no Project item has no status to move: say so in the walkthrough and carry on.

```bash
# item id of the issue on the board, then the Status field and its "In progress" option, by name
item=$(gh project item-list 4 --owner jobanmendpara --limit 1000 --format json \
  --jq '.items[] | select(.content.number == <n>) | .id')
field=$(gh project field-list 4 --owner jobanmendpara --format json --jq '.fields[] | select(.name == "Status")')
gh project item-edit --id "$item" \
  --project-id "$(gh project view 4 --owner jobanmendpara --format json --jq .id)" \
  --field-id "$(jq -r .id <<<"$field")" \
  --single-select-option-id "$(jq -r '.options[] | select(.name == "In progress") | .id' <<<"$field")"
```

Look the ids up by name each time rather than pasting them in: the Status options were renamed once already, and a stale id fails quietly. Confirm the move by reading the status back. If the move fails (a `gh` error or a missing `project` scope), don't stop the run: report it under "Decisions and open items" so the maintainer can drag the card.

If the run ends `NEEDS_HUMAN`, the ticket stays In progress, since the work is still open. If it ends `BLOCKED` at intake step 2, the claim never happened, so leave the status alone.

## 1. Intake

Run intake in one Sonnet subagent that returns its questions and drafts to you. You put them to the maintainer, since a subagent can't ask them anything, and send the answers back as pointers.

1. Fetch the ticket with `gh issue view <n> --comments` and state its title. Read its parent spec and the comments. A ticket's criteria appear as a `**Covers:** AC-x.y` line: read those criteria in the spec, which is their single source.
2. If a ticket that blocks this one is still open, stop with `BLOCKED` and name it.
3. Claim it: assign it to the maintainer (`gh issue edit <n> --add-assignee @me`) before any work, then move it to **In progress** (see "Status moves" below) so the board shows that someone has it.
4. Run the "plan-critic" skill on the ticket. A plan the repo contradicts is cheaper to correct now than after the build. Keep its `fix` findings as they are. Put each `ask` finding to the maintainer with its recommendation, and wait for the answers: the criteria depend on them.
5. Settle the criteria. With a spec and a `Covers` line, they are already written. Otherwise draft Given/When/Then statements with `AC-1`, `AC-2`… IDs from the ticket's text, the `fix` findings and the `ask` answers. Mark each criterion that only a person looking at the page can verify with `(Seen)`, because station 4 grades those from screenshots. Show them to the maintainer for approval. Stations 4 and 5 grade against them, so the build never starts on criteria nobody approved.
6. Post the **plan note**, a GitHub issue comment titled "Plan" (`gh issue comment <n>`), last, so it is final: the `fix` findings, the `ask` answers as decisions, and the approved criteria. The ticket's description stays as its author wrote it, and every later subagent receives the ticket ID, so the note travels as a pointer. Run plan-critic again only when an answer changed the ticket's scope.
7. Classify the work and say so in one line: **UI** (anything a User sees or touches in `apps/web`), **non-UI** (API, `packages/core`, scripts, docs), or **mixed**. A mixed ticket gets both stations. For UI work, add which gate applies: the **full gate** (a new surface or a new look: three radically different variants) or the **small gate** (the plan note settles the component, so the variants differ only in placement).

Done when the ticket is claimed and In progress, the plan note is posted, no `ask` finding is open, the maintainer has approved the criteria, and the classification and gate are stated.

## 2. UI gate

Skip this station for non-UI work.

1. Start a **design subagent** that calls the Skill tool with "impeccable" and "prototype" (the UI branch). Give it the ticket, the plan note, and the glossary (`CONTEXT.md`). It builds variants on the real page, behind `?variant=`, on stubbed data where the API isn't built yet, so the maintainer can judge the design before any backend work. Intake named the gate: the full gate builds three radically different variants, and the small gate builds two or three variations of placement. Each variant states what it needs beyond the ticket, such as a count the API doesn't return, so the maintainer weighs the hidden cost too. Put stubbed data in the prototype's own files and leave the real component and API untouched, so deleting the prototype leaves nothing behind.
2. Show the maintainer the result: run `pnpm preview` for a live address and login, and run `pnpm screenshots` for the page at phone and desktop width. Take the shots with the variant switcher hidden, so each one shows the design alone, and name each shot by variant and state. Capture every state the design has: each control on and off, the empty and no-match lists, a changed row, offline, and each role that sees a different page (an Admin and the Superadmin, for example). When the ticket touches display options such as sprite or type-icon styles, include each one it affects. `pnpm screenshots` can't sign in as the Superadmin until DEV-453 is done, so for that page use one throwaway Playwright script that signs in against the `pnpm preview` app, and delete the script afterwards. Say in the message how the shots were taken.
3. Ask the maintainer to pick a variant, ask for changes, reject all, or waive the gate for a change they consider too small to prototype. A waiver also counts as approval, once they say it in words. On changes, send them to a new design subagent with the same pointers plus the feedback, and show the result again. When the feedback widens the ticket's scope (a new menu, a new page), stop and ask the maintainer whether it becomes its own ticket or stays in this one. If it stays, add criteria for it to the plan note and get them approved before the build.
4. Record the verdict on the ticket as a comment: the chosen variant, what the maintainer asked to change, and the question the prototype settled. Commit the prototype to a throwaway `prototype/<ticket>` branch and link it in that comment. The working branch keeps only the approved design.

Done when the maintainer has said, in words, which variant is approved, or that the gate is waived. Silence, or "looks fine" about a different page, is not approval. Nothing in the build station starts before this.

## 3. Build

Branch off `origin/main` (or the integration branch the caller named), named `<n>-<slug>` after the ticket's issue number (such as `31-short-title`). Stay on that branch if it already exists. Create it in its own worktree, as `implement`'s Branch step shows.

- **Non-UI work**: start an **implementer subagent** that reads `.claude/skills/implement/SKILL.md` and follows it for the ticket. It reads the file because the Skill tool refuses "implement" for a subagent (the skill is marked for the maintainer to type), and the maintainer chose on 2026-12-09 to have subagents follow it this way. Tell it to stop after its Check step and its commit, because station 4 runs the review from outside, where the reviewers have no stake in the code; the implementer reports "Review: not run, because station 4 reviews it" in its hand-back, so a deliberate skip and an unplanned skip look different.
- **UI work**: start a **UI builder subagent** that calls the Skill tool with "impeccable" and turns the approved variant into real components, using "tdd" for behaviour and the glossary for every name in UI text. Delete the variant switcher and the other variants.
- **Mixed work**: build non-UI first when the UI depends on it, and run the UI builder against the finished API. The two touch different folders, so they can run in parallel when neither needs the other.

A worktree nested inside the main checkout (such as `.claude/worktrees/<ticket>`) fails plain `pnpm typecheck` in `apps/web`: `scripts/check-type-paths.mjs` stops because Nuxt resolves packages from the main checkout's `node_modules`. Tell the implementer, so it doesn't "fix" the code. It runs `vue-tsc --noEmit -p .nuxt/tsconfig.app.json` in `apps/web` instead, and reports both results.

Done when the branch holds the committed work, and the subagent has reported real results for `pnpm typecheck`, `pnpm lint`, `pnpm format:check` and the full test suite (`scripts/run-tests.sh <scratchpad>/<n>-test.log`, as the implement skill says), failures included. If the work changes the image reader's instructions, `seenTeamSchema`, the default model or image shrinking, the report must also hold the before and after `pnpm accuracy` summaries.

## 4. Verify

1. Run the "code-review" skill on the branch against `origin/main`, with the ticket as the spec source. It grades each `AC-n.m` as PASS, FAIL or UNVERIFIED with file:line evidence.
2. For every UI criterion marked `(Seen)`, look at the page yourself: save screenshots with `pnpm screenshots`, and read them. A Seen criterion is not verified by a passing test. A page that needs the Superadmin's login uses the same throwaway Playwright method as the UI gate. Screenshots don't show the address bar, so grade a criterion about the address from the code and its test, and say so in the table. When a criterion has a clause no screenshot can show (a state that needs more data than a test install has), grade it UNVERIFIED and say what would show it.
3. Put the findings to the maintainer and wait for them to admit or dismiss each. Have a subagent read `.claude/skills/fix-review/SKILL.md` and follow it for the admitted ones, on the same footing as "implement" (the Skill tool refuses it too, and the maintainer approved reading the file). It re-reviews and caps at two cycles. When its hand-back says the re-review didn't run, run "code-review" yourself on the fixed branch, then commit, before step 4 continues.
4. **Polish (UI work only).** Once the verdict is `APPROVE`, or the maintainer has accepted each remaining finding in words, start a **polish subagent** (Sonnet, per the table above) that calls the Skill tool with "impeccable" and the `polish` command, on the pages and components the branch changed. Polish runs after acceptance so it refines code that has already been graded, and it must not change behaviour, glossary terms in UI text, or anything an `AC-n.m` pins down. It commits its work as its own commit, so the re-check below can look at the polish alone and the maintainer can drop it.
5. **Re-check the polish.** Polish touched graded code, so the earlier verdict doesn't cover it. Re-run `pnpm typecheck`, `pnpm lint`, `pnpm format:check` and the full suite with `scripts/run-tests.sh <scratchpad>/<n>-test.log` (with the nested-worktree guard note below), save fresh `pnpm screenshots` for every `(Seen)` criterion and read them, and run "code-review" on the polish commit alone against the ticket. If any criterion drops from PASS, or a check fails for a real cause, have a subagent follow `.claude/skills/fix-review/SKILL.md` on it (same footing as step 3, one cycle); if it's still failing, revert the polish commit and say so under "Decisions and open items". Skip steps 4 and 5 when the ticket has no UI work.

A check that fails only because of the environment doesn't block `APPROVE`: the nested-worktree typecheck guard, or a git-excluded local file such as `.impeccable/hook.cache.json` tripping `pnpm format:check`. Show that the real check passes another way (the `vue-tsc` command above, or `prettier --check` on the changed files), and list the failure under "Checks" with its cause. A failure with any other cause blocks.

Done when the verdict is `APPROVE`, or the maintainer has accepted each remaining finding in words, and, for UI work, the polish commit has passed its re-check or been reverted. A cap reached with blocking findings left ends the run as `NEEDS_HUMAN`.

## 5. Walkthrough

Write the walkthrough for a reader who hasn't followed the session. Lead with what a User can now do, then follow the order a person would read the change in: data and rules first, API next, UI last. Use the repo's glossary terms.

```markdown
# <ticket title> (#<n>)

STATUS: DONE | NEEDS_HUMAN | BLOCKED
BRANCH: <branch>  ·  BASE: <origin/main or integration branch>

## What changed
<two or three sentences, in terms of what a User or the maintainer can now do>

## Walkthrough
<one short section per area, in reading order: what changed, why, and where
(file:line). Show the key shape with the smallest view that makes the point:
pseudocode, a call tree, or a diff sketch.>

## Acceptance criteria
| Criterion | Result | Evidence |
| --- | --- | --- |
| AC-n.m | PASS / FAIL / UNVERIFIED | file:line, test name or screenshot |

## Checks
<each pnpm command and its real result; accuracy summaries when they apply>

## Decisions and open items
<UI variant chosen and why; findings the maintainer dismissed; anything the
maintainer still needs to decide; Merge Danger, one-way or two-way door>
```

Show it in the session, and comment its Summary and Acceptance criteria sections on the ticket. Write it so those sections lift straight into the "pr" skill's body when the maintainer asks for the PR.

Done when every criterion in the ticket's `Covers` line has a row, and every non-PASS row says what would verify it.

## Return value

A caller reads these three things and nothing else: `STATUS`, the branch, and the criteria table. `DONE` means station 4 ended in `APPROVE`. `NEEDS_HUMAN` means a gate is waiting on the maintainer and the walkthrough says which. `BLOCKED` means the run couldn't start or proceed, with the reason.
