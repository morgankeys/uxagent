# Releasing uxagent

For whoever releases the package. How a release reaches npm, step by step. What the
change log is and why every release needs a tag is in "The change log" in
[`architecture.md`](architecture.md).

## At a glance

Every release, with `0.2.0` as the example. Each step is explained in "Each release"
below. Before the first release, the name is claimed with a placeholder; see "The first
release". Alphas before 0.1.0 are in "Alpha testing".

| | Where | What |
| --- | --- | --- |
| 0 | Figma, a branch | When the starter's Figma file changed: save a local copy, commit it and its checksum |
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

0. When the shadcn starter's Figma file changed since the last release, refresh the copy
   in the repo first, on the release branch or in a pull request before it. Projects
   download the `.fig` from GitHub at the release's tag, so it has to be in the tagged
   commit.

   1. In Figma, open the source file (`CyjGotTJ6Rzmqu2Xi2GxKg`, "shadcn UI - Code to
      Figma"). Check that the Cover frame is still the file's thumbnail, then choose
      **Main menu > File > Save local copy**.
   2. Replace `starters/shadcn/figma/shadcn UI - Code to Figma.fig` with it, and put its checksum
      in `starters/shadcn/starter.json` (`figma.sha256`):

      ```bash
      shasum -a 256 "starters/shadcn/figma/shadcn UI - Code to Figma.fig"
      ```

      `npm test` fails until the two match.
   3. Export the `Theme` collection from the same Figma version, so the file and the
      tokens a project gets agree, and replace
      `starters/shadcn/seeds/design-system/tokens/Theme.zip` with it. Check the build
      still works: in a scratch project, `npx uxagent setup --starter shadcn` builds
      `theme.css` from it.
   4. In `docs/shadcn-quickstart/build-log.md`, record which Figma version the `.fig`
      came from (its name or date in the file's version history), and its checksum.
   5. Check its size with `ls -lh`. GitHub warns above 50 MB and refuses files above
      100 MB; past 50 MB, decide on Git LFS before committing.

   The `.fig` is never in the npm package (`package.json` leaves out
   `starters/*/figma/`), and a test fails if one gets in.

   To take a newer shadcn/ui into the starter's components, run
   `npm run refresh-shadcn -- --commit <sha|main>` before the release. It fetches shadcn's
   repository at that commit, rewrites the copies in `starters/shadcn/stacks/` and pins
   their packages. Look at the diff, build a React prototype in a workspace started from
   the starter (`create-prototype --starter shadcn --starter-stack default`, then
   `stack-setup --stack react` and its `build`), and check the Figma file still follows
   the code.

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
repository. Every real version, alphas included, then goes through the workflow. No npm
token is ever stored in GitHub.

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

### On the day of the first release through the workflow

That is the first alpha on npm (see "Alpha testing"), or 0.1.0 if there is none.

1. On npmjs.com, in the package's settings, add a trusted publisher: GitHub Actions,
   repository `morgankeys/uxagent`, workflow `release.yml`, allowing stage only. One
   that no release uses within 48 hours of being added expires; add it again if it did.
2. In the package's settings, under Publishing access, choose "Require two-factor
   authentication and disallow tokens".
3. Follow "Each release". That day was 0.1.0-alpha.1: its entry,
   `changes/0.1.0-alpha.1.json`, has `previous: null` as the first release, and every
   later entry is written by comparing with the tag before it.

### After 0.1.0 is public

```bash
npm deprecate uxagent@0.0.0 "Placeholder. Use 0.1.0 or later."
```

npm then warns anyone who installs the placeholder. Every release built by the workflow
gets provenance: the package page shows the repository and workflow it was built by.
npm's documentation does not say whether provenance is kept when a staged version is
approved; the first release through the workflow is the first to show it.

## Alpha testing

Before 0.1.0, the package is tried in two stages, and `latest` stays the placeholder
until 0.1.0. Tarballs come first because every alpha on npm leaves a
`changes/<version>.json` and a tag behind for good, and the change-log files ship to
every project; keep npm alphas few.

### First: tarballs

Nothing goes to npm or into `changes/`. From a clean checkout of the commit to test:

```bash
git switch main && git pull && npm ci && npm test && npm run test:docs
mkdir -p ~/uxagent-tarballs
npm pack --pack-destination ~/uxagent-tarballs
V=$(node -p "require('./package.json').version")
mv ~/uxagent-tarballs/uxagent-$V.tgz ~/uxagent-tarballs/uxagent-$V-$(git rev-parse --short HEAD).tgz
```

Every tarball says the version in `package.json`, so the commit in the file name tells
them apart. `npm pack` needs the folder to exist, hence the `mkdir`. Send it to the tester, who points `UXAGENT_PACKAGE` at it (an absolute
path):

```bash
export UXAGENT_PACKAGE=/path/to/uxagent-<version>-abc1234.tgz

# In an existing codebase:
npm install -D "$UXAGENT_PACKAGE"
npx uxagent setup

# Or a new prototype workspace:
npm exec --yes --package="$UXAGENT_PACKAGE" -- uxagent create-prototype my-idea
```

For a newer tarball, the tester sets `UXAGENT_PACKAGE` to it and runs
`npx uxagent update`, which installs from `UXAGENT_PACKAGE` instead of npm.

### Then: pre-releases on npm, under `next`

An alpha is a release like any other, numbered `0.1.0-alpha.1`, `0.1.0-alpha.2`, and so
on: follow "Each release" with that version. The workflow stages a version with a `-` in
it under the `next` tag, so `latest` does not move, and you approve each one.

- `changes/` holds one entry per version that was released, so there is none for 0.1.0
  until 0.1.0 itself: `npm run changes` writes it then, comparing with the last alpha's
  tag.
- A one-line `CHANGELOG.md` entry is enough for an alpha; the 0.1.0 entry sums them up.

Testers install the alpha by its tag:

```bash
# In an existing codebase:
npm install -D -E uxagent@next
npx uxagent setup

# Or a new prototype workspace:
npx uxagent@next create-prototype my-idea
```

A plain `npx uxagent` or `npm install uxagent` gets the placeholder until 0.1.0. A tester
coming from a tarball installs the alpha the same way; setup brings the project in line
with whatever version is installed.

`npx uxagent update` moves a tester to the newest alpha: when the installed version is a
pre-release, it takes the higher of the `next` and `latest` tags (so an alpha tester
reaches 0.1.0 when it is released), and it never installs a
version older than the installed one. A tester on a tarball of a newer commit has the
version in that commit's `package.json`; when that is later than npm's newest alpha,
`update` says so and installs nothing, and the tester moves to npm with
`npm install -D -E uxagent@next` and then `npx uxagent setup` once that alpha is out.
