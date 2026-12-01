# TASK

Pull request #{{PR}} for branch `{{BRANCH}}` could not be merged: **{{PROBLEM}}**. Fix it on this branch.

- **conflict:** run `git fetch origin main && git merge origin/main`. Resolve every conflict by reading both sides and keeping the intent of both. Never drop the other side's work.
- **checks-failed:** find the failure with `gh pr checks {{PR}}` and `gh run view <run-id> --log-failed`, then fix the cause, not the test.

Then run the project's checks (`npm run typecheck`, `npm test`, `npm run build`, whichever exist) until they pass, and commit with a message starting `fix(pr #{{PR}}):`.

Do not push: the orchestrator pushes and retries the merge.
