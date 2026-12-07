# Releasing uxagent

For whoever releases the package. How a release reaches npm, step by step. What the
change log is and why every release needs a tag is in "The change log" in
[`architecture.md`](architecture.md).

## At a glance

Every release, with `0.2.0` as the example. Each step is explained in "Each release"
below. The first release has a few steps more; see "The first release".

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
- It cannot make a version public. After the first release it can only stage, and
  approving takes a maintainer's two-factor code. A tag pushed by mistake, or by someone
  else with push access, ends up waiting for approval, and can be rejected.
- After the first release it holds no secret. npm trusts the workflow file in this
  repository instead (trusted publishing), so there is no token to leak or renew.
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

npm can set up trusted publishing only for a package that exists, so 0.1.0 signs in with
a token, and every later release signs in without one.

Before tagging `v0.1.0`:

1. Make an npm account, verify its email, and turn on two-factor authentication, with a
   security key or an authenticator app.
2. On npmjs.com, create a granular access token that can only stage, and that expires in
   a day or two.
3. In the GitHub repository, add it under Settings, Secrets and variables, Actions, as
   `NPM_TOKEN`.

`changes/0.1.0.json` already exists: the first release has no previous release to compare
with, so its `previous` is `null` and nothing is listed as changed. Then follow "Each
release", leaving out `npm version` and `npm run changes` in step 1, since `package.json`
already says 0.1.0.

After approving 0.1.0:

1. Delete the token on npmjs.com, and the `NPM_TOKEN` secret in GitHub.
2. In the package's settings, under Publishing access, choose "Require two-factor
   authentication and disallow tokens".

Before the next release, on the day you tag it: on npmjs.com, in the package's settings,
add a trusted publisher: GitHub Actions, repository `morgankeys/uxagent`, workflow
`release.yml`, allowing stage only. A trusted publisher that is not used within 48 hours
of being added expires, so add it when the release is ready, and add it again if it
expired.

From then on, the workflow needs no secret, and every release gets provenance: the
package page shows the repository and workflow each version was built by. npm's
documentation does not say whether provenance is kept when a staged version is approved,
so 0.1.0 may show none.
