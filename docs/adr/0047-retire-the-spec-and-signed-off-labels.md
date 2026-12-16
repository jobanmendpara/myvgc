# 47. Retire the spec and signed-off labels

Date: 2026-12-11
Status: Accepted. Amends ADR 46. Amended by ADR 48: a spec is an Orbit task labelled Feature.

## Context
ADR 46 kept `spec` and `signed-off` because they record state, not kind. The only thing that read them was a gate in the skills: `/to-tickets` refused a `spec` issue without `signed-off`, and `/to-spec` told the agent that only the maintainer adds it. No workflow or script reads either label. One open issue carried `spec`, and two closed ones carried `signed-off`.

## Decision
- **The `spec` and `signed-off` labels are retired.**
- **A spec is a Feature issue** written by `/to-spec`, with no kind label.
- **The maintainer's approval is given in conversation.** `/to-spec` says the spec waits on it, and `/to-tickets` asks the user to confirm the criteria are final before it breaks a spec down.
- **Criteria are fixed once approved.** Changing one needs the maintainer's approval again, and the tickets that cover it are updated.

## Consequences
- Nothing in the tracker shows that a spec was approved, so the check rests on the skills asking. A comment on the spec can record the approval.
- If a gate that a machine can check is wanted again, a label or a Project Status such as Approved can come back, and this ADR can be replaced.
