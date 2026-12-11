---
name: to-spec
description: "Turn the current conversation into a spec and publish it to the project issue tracker: no interview, just synthesis of what you've already discussed."
disable-model-invocation: true
---

This skill takes the current conversation context and codebase understanding and produces a spec. Do NOT interview the user; just synthesize what you already know.

The issue tracker and triage label vocabulary should have been provided to you. If not, tell the user to run `/setup-matt-pocock-skills`.

## Process

1. Explore the repo to understand the current state of the codebase, if you haven't already. Use the project's domain glossary vocabulary throughout the spec, and respect any ADRs in the area you're touching.

2. Sketch out the seams at which you're going to test the feature. Existing seams should be preferred to new ones. Use the highest seam possible. If new seams are needed, propose them at the highest point you can. The fewer seams across the codebase, the better - the ideal number is one.

Check with the user that these seams match their expectations.

3. Write the spec using the template below. Give every user story its acceptance criteria (see **Acceptance criteria** below), and put work only a person can do under **Human work**.

4. Publish it to the project issue tracker as a Feature issue, with no kind label and no triage label. The criteria are part of what the maintainer approves, so tell the user the spec waits on their approval, and that `/to-tickets` asks for it again before it breaks the spec down.

## Acceptance criteria

Each criterion is one Given/When/Then statement under its user story, with a stable ID in bold: `**AC-n.m**` is story n, criterion m. Tickets, tests and reviews cite them by that bold ID.

- **Tested** is the default: behaviour a test can check, at the highest seam the Testing Decisions name.
- **Seen** is only visible on screen, proven by a `pnpm screenshots` shot judged against the criterion. Write `(Seen)` right after the ID.
- Make each criterion narrow enough that one small, compiling change to the code could break it and a test would fail on an assertion. A criterion no change could break proves nothing.
- Criteria are fixed once the maintainer approves the spec. Changing one means the maintainer approves the change, and the tickets that cover it are updated to match.

<spec-template>

## Problem Statement

The problem that the user is facing, from the user's perspective.

## Solution

The solution to the problem, from the user's perspective.

## User Stories

A LONG, numbered list of user stories. Each user story should be in the format of:

1. As an <actor>, I want a <feature>, so that <benefit>

<user-story-example>
1. As a mobile bank customer, I want to see balance on my accounts, so that I can make better informed decisions about my spending
</user-story-example>

This list of user stories should be extremely extensive and cover all aspects of the feature.

Under each story, list its acceptance criteria:

<criteria-example>
3. As the maintainer, I want `--dry-run`, so that I can see what a Run would do before it costs anything.
   - **AC-3.1** Given a spec with tickets, when run with `--dry-run`, then it prints the frontier in order, and it writes nothing to GitHub.
   - **AC-3.2** (Seen) Given a Team with six Pokémon builds, when the page loads at phone width, then every Sprite sits beside its species name.
</criteria-example>

## Human work

Work only a person can do, such as creating accounts or apps, credentials, settings in a third-party dashboard, or a later sign-off. Number each item `H-n` and end it with a "*Done when:*" check in place of criteria. Leave the section out when there is none.

## Implementation Decisions

A list of implementation decisions that were made. This can include:

- The modules that will be built/modified
- The interfaces of those modules that will be modified
- Technical clarifications from the developer
- Architectural decisions
- Schema changes
- API contracts
- Specific interactions

Do NOT include specific file paths or code snippets. They may end up being outdated very quickly.

Exception: if a prototype produced a snippet that encodes a decision more precisely than prose can (state machine, reducer, schema, type shape), inline it within the relevant decision and note briefly that it came from a prototype. Trim to the decision-rich parts, not a working demo, just the important bits.

## Testing Decisions

A list of testing decisions that were made. Include:

- A description of what makes a good test (only test external behavior, not implementation details)
- Which modules will be tested
- Prior art for the tests (i.e. similar types of tests in the codebase)

## Out of Scope

A description of the things that are out of scope for this spec.

## Further Notes

Any further notes about the feature.

</spec-template>
