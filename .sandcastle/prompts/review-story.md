# TASK

Review the changes for story `{{TICKET_REF}}` on branch `{{BRANCH}}` with the `bmad-code-review` skill, then fix what matters.

No person is present. Wherever the skill would present findings or ask what to do, decide yourself:

- **The change to review:** `git diff main...HEAD` and `git log main..HEAD`. The story file and its plan are found with `uv run _bmad/method/scripts/tickets.py --project-root . find "{{TICKET_REF}}"`.
- **Fix** every high and medium finding that is in this story's scope.
- **Defer** low findings and anything outside the story, and list them at the end.
- After fixing, run the project's checks (`npm run typecheck`, `npm test`, `npm run build`, whichever exist) and make them pass.
- Commit the fixes with a message starting `review({{TICKET_REF}}):`. If nothing needed fixing, commit nothing.

Do not change the story's status, do not push and do not open a pull request: the orchestrator does that.

Finish with a short list: findings fixed, findings deferred.
