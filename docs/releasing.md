# Releasing uxagent

For whoever releases the package. How a release reaches npm, step by step. What the
change log is and why every release needs a tag is in "The change log" in
[`architecture.md`](architecture.md).

## At a glance

Every release, with `0.2.0` as the example. Each step is explained in "Each release"
below. Before the first release, the name is claimed with a placeholder; see "The first
release".

| | Where | What |
| --- | --- | --- |
| 1 | a branch | `npm version 0.2.0 --no-git-tag-version`, then `npm run changes` |
| 2 | a branch | A `## 0.2.0 (<date>)` entry in `CHANGELOG.md` |
| 3 | a branch | `npm test && npm run test:docs`, commit, push, open a pull request, merge it |
| 4 | `main` | `git tag v0.2.0 && git push origin v0.2.0`: this starts the release |
| 5 | GitHub, Actions tab | The Release workflow passes, and the version is staged on npm |
| 6 | your machine | `npm stage list uxagent`, `npm stage download <stage-id>`, and try the tarball |
| 7 | your machine | `npm stage approve <stage-id>` and your two-factor code: now it is public |
| 8 | your machine, GitHub | `npm view uxagent version dist-tags`, then a GitHub release from the tag |

Two steps decide: pushing the tag (4) sends the release to npm's waiting area, and
approving it (7) makes it public. Nothing else releases anything.

## How a release works

A release is a commit on `main` whose `package.json` has the new version, with its
`changes/<version>.json` and its `CHANGELOG.md` entry. Pushing the tag `v<version>` on
that commit runs `.github/workflows/release.yml`, which:

1. fails unless the tag is `v` plus the version in `package.json`, and the commit is on
   `main`;
2. runs `npm test` and `npm run test:docs`, so a missing or stale change-log entry stops
   the release;
3. stages the version on npm with `npm stage publish --provenance`, under the `latest`
   tag, or `next` for a pre-release such as `0.2.0-beta.1`.

A staged version is not public. It waits on npm until a maintainer reviews it and approves
it with two-factor authentication. Merging to `main` never releases anything, and neither
does the workflow on its own.

Approving needs npm 11.15 or later on your own machine (`npm install -g npm@latest`), and
`npm login` to an account that maintains the package.

### What the workflow can and cannot do

- It runs only when someone pushes a tag that starts with `v`. Pushing a branch or
  merging a pull request does not run it.
- It cannot make a version public. It can only stage, and approving takes a
  maintainer's two-factor code. A tag pushed by mistake, or by someone
  else with push access, ends up waiting for approval, and can be rejected.
- It holds no secret. npm trusts the workflow file in this repository instead (trusted
  publishing), so there is no token to leak or renew.
- It is the only way a release gets provenance. npm adds provenance only to a version
  built in CI, never to one published from a laptop.

## Each release

1. Prepare the release on a branch, like any other change:

   ```bash
   git switch main && git pull && git fetch --tags
   git switch -c uxa-<n>-release-<version>
   npm version <version> --no-git-tag-version
   npm run changes
   ```

   `npm version` sets the version in `package.json` and `package-lock.json` and makes no
   commit or tag. `npm run changes` writes `changes/<version>.json` by comparing with the
   previous release's tag, which is why the tags are fetched first.

2. Add the release to `CHANGELOG.md`: a `## <version> (<date>)` entry that says what
   changed for the people who use uxagent. The date is the day you plan to approve it.

3. Check, commit, and merge:

   ```bash
   npm test && npm run test:docs
   git commit -am "Release <version> (UXA-<n>)"
   git push -u origin HEAD
   ```

   Open a pull request, wait for CI, and merge it.

4. Tag the merged commit and push the tag. This starts the release:

   ```bash
   git switch main && git pull
   git tag v<version>
   git push origin v<version>
   ```

5. Watch the Release workflow in the repository's Actions tab. When a step fails, nothing
   reached npm: delete the tag (`git tag -d v<version> && git push --delete origin
   v<version>`), fix the problem through a pull request, and tag again.

6. Review what was staged:

   ```bash
   npm stage list uxagent
   npm stage download <stage-id>
   ```

   The download is the exact tarball that would go live. Try it in a scratch folder
   outside the repo, as in "Trying the package in a real project" in `architecture.md`.

7. Approve it, or reject it:

   ```bash
   npm stage approve <stage-id>
   npm stage reject <stage-id>
   ```

   Approving asks for your two-factor code, and then the version is public. A staged
   version keeps its version number, so treat a rejected version as used: the fix is
   released as the next patch version.

8. Check it, and announce it:

   ```bash
   npm view uxagent version dist-tags
   ```

   Then create a GitHub release from the tag, with the `CHANGELOG.md` entry as its notes.

A version number can never be used twice on npm, even after it is unpublished. An
unpublish is allowed within 72 hours of publishing when nothing depends on the package,
and rarely after; prefer releasing a fixed patch version, and `npm deprecate` the broken
one.

## The first release

npm can set up trusted publishing only for a package that exists. So the name is claimed
first with a placeholder, version 0.0.0, published by hand from a folder outside this
repository. 0.1.0 is then the first real release, through the workflow like every other.
No npm token is ever stored in GitHub.

### Once: the account

Make an npm account, verify its email, and turn on two-factor authentication, with a
security key or an authenticator app. Then, on your machine:

```bash
npm install -g npm@latest
npm login
```

### The placeholder

From an empty folder outside the repository:

```bash
mkdir ~/uxagent-placeholder && cd ~/uxagent-placeholder
cat > package.json <<'JSON'
{
  "name": "uxagent",
  "version": "0.0.0",
  "description": "Placeholder. The first release of uxagent is 0.1.0.",
  "license": "MIT",
  "author": { "name": "Morgan Keys", "url": "https://github.com/morgankeys" },
  "repository": { "type": "git", "url": "git+https://github.com/morgankeys/uxagent.git" }
}
JSON
printf '# uxagent\n\nThe first release is on its way. See https://github.com/morgankeys/uxagent\n' > README.md
npm publish --dry-run
npm publish
npm view uxagent
```

`npm publish --dry-run` lists the two files it would publish; `npm publish` asks for your
two-factor code. The placeholder has no `bin`, so `npx uxagent` fails plainly until 0.1.0
is out, and it needs no git tag and no `changes/` entry: it is not a release of this
repository. Don't leave it as the only version for long; npm can hand an empty package's
name to someone who asks for it.

### On the day of 0.1.0

1. On npmjs.com, in the package's settings, add a trusted publisher: GitHub Actions,
   repository `morgankeys/uxagent`, workflow `release.yml`, allowing stage only. One
   that no release uses within 48 hours of being added expires; add it again if it did.
2. In the package's settings, under Publishing access, choose "Require two-factor
   authentication and disallow tokens".
3. Follow "Each release", leaving out `npm version` and `npm run changes` in step 1:
   `package.json` already says 0.1.0, and `changes/0.1.0.json` already exists. As the
   first release, it has no previous release to compare with, so its `previous` is
   `null` and nothing is listed as changed.

### After 0.1.0 is public

```bash
npm deprecate uxagent@0.0.0 "Placeholder. Use 0.1.0 or later."
```

npm then warns anyone who installs the placeholder. Every release from 0.1.0 on is built
by the workflow, and gets provenance: the package page shows the repository and workflow
it was built by. npm's documentation does not say whether provenance is kept when a
staged version is approved; 0.1.0 is the first to show it.
