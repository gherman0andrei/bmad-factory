# TASK

You are running the BMAD Method backlog step inside a Sandcastle sandbox, **unattended**: no person is present, so run headless and ask nothing.

Use the `bmad-agent-po` skill (Sofia, the Product Owner) to turn the active initiative `{{INITIATIVE}}` into a buildable backlog in the **repo ticket store** (the ticket tree under `_bmad-output/{{INITIATIVE}}/`).

Approved inputs (both are on main and settled):

- PRD: `{{PRD}}/`
- Architecture: `{{ARCHITECTURE}}/`

# WHAT TO PRODUCE

1. Write the initiative's Requirements from the PRD, citing its ids.
2. Slice the initiative into epics, using the PRD's epic map where it has one.
3. Slice every epic into small, vertical-slice stories and **refine every story** into a Refined Story with Given/When/Then acceptance criteria that cite the epic's requirement ids and respect the architecture.
4. Set build order and `after` dependencies so `tickets.py next` only offers a story once what it needs is done. Put foundational stories (project setup, CI, shared models) first.
5. Mark a story `hitl` only when part of it truly needs a person (credentials, a product decision, a manual step).
6. Run the skill's validate checks on the tree and fix what they report.

Keep the **repo** store: do not configure or publish to an external tracker, because the build agents record their status in the tree. Record product gaps as `Open question:` lines, never as invented answers.

Write no implementation code.

# COMMIT

Commit everything under `_bmad-output/{{INITIATIVE}}/` with the message `Backlog: <n> epics, <m> stories for {{INITIATIVE}}`. Do not push.

Finish with a short summary: the epics, the number of stories in each, and any open questions.
