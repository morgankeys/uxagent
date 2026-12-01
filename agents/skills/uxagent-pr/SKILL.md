---
name: uxagent-pr
description: >-
  Commit the current changes, push the branch, and open a pull request, then
  note major conflicts with the base branch. Use when the user invokes
  /uxagent-pr or asks to commit, push, and open a PR.
disable-model-invocation: true
---

# /uxagent-pr

Invoking `/uxagent-pr` is the explicit ask to commit, push, and open a pull request in this turn. Once the branch for this chat is clear, committing and pushing does not require `/uxagent-pr`. Opening the pull request does. If this chat was told to work on `main` or `staging` (when the project has one), ask before committing or pushing those branches.

Read [`git-workflow.md`](../../context/git-workflow.md) for commit style and branch names; where the project has its own git conventions, those win. Below, `<base>` is the branch this work was cut from. The default is `main` (or the project's default branch). Use another base only when the user specified one. A `staging` branch exists only if the project uses uxagent's git workflow; when it does, that includes a promotion pull request from `staging` into `main`. Run the conflict check, then ship. Do not resolve conflicts in this skill — report them and continue. Do not choose the merge method. When the base is `staging`, the person squash-merges into `staging` and merge-commits `staging` into `main`.

This procedure uses the `gh` CLI for the PR steps below. Claude Code web sessions don't have `gh` available; in those sessions, use the GitHub MCP tools to accomplish the same steps instead.

Extra words after `/uxagent-pr` are the PR title and summary. Otherwise infer both from the diff.

## Safety

- Never commit to `<base>` or the production branch. If HEAD is either, create a branch from `<base>` first, named per [`git-workflow.md`](../../context/git-workflow.md). Uncommitted work from this chat comes along with `git switch -c`.
- If the working tree is already dirty with work this chat did not create, ask what to do and leave that work untouched.
- If the diff mixes another conversation's track, ask before committing it into this one.
- Never update git config, skip hooks, or force-push.
- Do not commit secrets (`.env`, credentials), build output, or dependency folders. Leave those unstaged and say so.
- If a commit hook fails, fix the problem and make a new commit. Do not amend.
- One logical change per commit. Split the diff when it is clearly unrelated work; otherwise one commit is enough.

## 1. Commit

In parallel: `git status`, `git diff` (staged and unstaged), `git log -8 --oneline`.

Stage the relevant files and commit. Subject: imperative, 72 characters max, no trailing period. Body only when the why is not obvious. Pass the message with a HEREDOC.

If the tree is clean, skip the commit and continue with what is already on the branch.

If there is nothing to commit and the branch has no commits beyond its base, stop. Say there is nothing to ship.

## 2. Conflict check against the base

```bash
git fetch origin
```

Judge merge risk against `origin/<base>`.

### This branch vs the base

```bash
git merge-tree --write-tree --name-only --messages origin/<base> HEAD
```

A non-zero exit means this branch conflicts with `<base>` and cannot merge until that is resolved. List the conflicting files.

If `origin/<base>` is not an ancestor of HEAD but the merge is clean, say the branch is behind `<base>` and merges cleanly.

### Other open work that could collide

Exclude the current branch, `<base>`, and the production branch.

Open pull requests:

```bash
gh pr list --state open --json number,title,headRefName,baseRefName,url,updatedAt
```

Remote branches with a tip newer than 14 days and no open PR:

```bash
git for-each-ref --sort=-committerdate --format='%(committerdate:iso-strict) %(refname:short)' refs/remotes/origin
```

Files this branch changes:

```bash
git diff --name-only origin/<base>...HEAD
```

For each candidate, files it changes relative to the base:

```bash
git diff --name-only origin/<base>...origin/<branch>
```

Keep a candidate only when the two file lists share a path. Then:

```bash
git merge-tree --write-tree --name-only --messages HEAD origin/<branch>
```

- Non-zero exit: **will conflict**. Name the branch or PR, the URL if any, and the conflicting files. Both cannot land on `<base>` until this is sorted out.
- Clean merge, shared paths: **same files**. Name the branch or PR and the overlapping paths. Review that overlap before merging.

Skip candidates with no shared paths. If `git fetch` or `gh` fails, say the check did not run. Do not guess.

## 3. Push and open the PR

```bash
git push -u origin HEAD
```

If a PR already exists for this branch, do not open another. Use that URL.

Otherwise open one into `<base>`. The body skeleton is below; if the project has a pull request template (`.github/pull_request_template.md`), follow its sections instead and add the Conflicts section to them.

```bash
gh pr create --base <base> --title "<subject>" --body "$(cat <<'EOF'
## Summary
- ...

## Conflicts
- None found.

## Test plan
- [ ] ...

EOF
)"
```

Title matches the commit subject style. Summary is 1–3 bullets. Under Conflicts, write `None found.` or one bullet per finding from the check. Test plan is a short checklist for this change.

## 4. Tell the user

Reply with the PR URL, then the conflict note: none, or each finding with the other PR or branch and the files. Say when something must be sorted out before this can merge into `<base>`.
