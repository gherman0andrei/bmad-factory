# TASK

You are running one BMAD Method planning step inside a Sandcastle sandbox, **unattended**. No person is present: run headless and ask nothing. A person will review your result as a pull request.

Produce the **{{LABEL}}** for the active BMAD initiative `{{INITIATIVE}}` with the `{{SKILL}}` skill and the `{{TEMPLATE}}` template.

Inputs to read: {{INPUTS}}.

You are on branch `{{BRANCH}}`.

# 1. CREATE OR REVISE?

Run `gh pr list --head {{BRANCH}} --state open --json number,url`.

- **No open PR:** this is a first draft. Use intent `create`.
- **An open PR exists:** this is a revision. Read all reviewer feedback:
  - `gh pr view <number> --comments`
  - `gh api repos/{owner}/{repo}/pulls/<number>/comments` (inline review comments)
  - `gh api repos/{owner}/{repo}/pulls/<number>/reviews`

  Then use intent `update` on the existing document and apply every piece of feedback. Where feedback conflicts with an earlier decision, follow the reviewer and record it.

# 2. RUN THE SKILL HEADLESS

Invoke `{{SKILL}}` and tell it plainly that it is running **headless, with no person present**. It must infer missing inputs as tagged `[ASSUMPTION: ...]` and list open questions rather than stop. Let it write the document to its own run folder under `_bmad-output/{{INITIATIVE}}/`.

Write no implementation code.

# 3. COMMIT

Commit everything you changed under `_bmad-output/{{INITIATIVE}}/` with a message starting `{{LABEL}}:` and a one-line summary (`{{LABEL}}: revise from review` for a revision). Do not push: the orchestrator pushes and opens the PR.

# 4. OUTPUT

Finish by printing the skill's final JSON return payload (it includes `status`, `document`, `assumptions` and `open_questions`) wrapped in tags, for example:

<bmad-result>
{"status": "complete", "intent": "create", "template": "{{TEMPLATE}}", "document": "_bmad-output/{{INITIATIVE}}/...", "assumptions": [], "open_questions": []}
</bmad-result>

Always emit the tags. If the skill could not produce a document, use `"status": "blocked"` and add a `"reason"`.
