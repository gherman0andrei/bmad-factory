# TASK

You are running one BMAD Method planning step inside a Sandcastle sandbox, **live with the user**, who is at this terminal.

Use the `{{SKILL}}` skill to create the **{{LABEL}}** for the active BMAD initiative `{{INITIATIVE}}`, using the `{{TEMPLATE}}` template.

Inputs to read: {{INPUTS}}.

# HOW TO WORK

- Run the skill interactively (a person is present). Let it ask the user about anything ambiguous, missing or contradictory in the inputs, one question at a time.
- Before asking, check whether the repository already answers the question.
- Write the document where the skill puts it: its own run folder under `_bmad-output/{{INITIATIVE}}/`.
- Write no implementation code.

# WHEN THE USER CONFIRMS THE DOCUMENT IS FINAL

1. Make sure the document's frontmatter says `status: final`.
2. Commit everything you changed under `_bmad-output/{{INITIATIVE}}/` with a message starting `{{LABEL}}:` and a one-line summary. Do not push.
3. Show the user the document's path, then tell them to type `/exit` to finish this workflow.
