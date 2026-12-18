# Releases

HDES uses a separate release pull request against `main`.
Feature and fix changes can first accumulate on `dev`, then enter `main` through a normal pull request.
The Release workflow runs on pushes to `main` and updates the release pull request using Conventional Commits.
Merge that release pull request when its version and changelog are ready.
There is no automatic merge.

## Repository setup

In Settings > Actions > General, enable **Allow GitHub Actions to create and approve pull requests** when using the built-in token.
The workflow grants write access only to the release management and publication jobs.

For automatic CI checks on release pull requests, configure the repository Actions secret `RELEASE_PLEASE_TOKEN` with a fine-grained personal access token limited to this repository.
The token needs Contents, Pull requests, and Issues read/write permissions.
Renew the token before its expiry.
An existing GitHub App integration can instead generate an installation token at runtime and supply it to the release-please action.
Never put tokens in repository files.
Without this secret, the workflow uses `GITHUB_TOKEN`, which can create release pull requests but does not trigger their `pull_request` CI workflows.
Do not require checks that cannot run with your chosen token setup.

## Versioning

`package.json` is the source of the plugin version.
The Node release strategy updates it and `package-lock.json`, generates `CHANGELOG.md`, and maintains `.release-please-manifest.json`.
Do not edit the generated changelog manually.
The initial version baseline is `0.1.0`; the first proposed release is calculated from existing releasable commits rather than forced to `0.1.0`.

Use Conventional Commit titles for feature and fix PRs and preserve them in the squash commit that reaches `main`.
A `fix:` increments the patch version, a `feat:` increments the minor version, and a breaking change marked with `!` or `BREAKING CHANGE:` increments the major version, including before `1.0.0`.
When merging a collected `dev` branch, preserve its conventional commits with a merge commit or provide an accurate conventional squash message covering its changes.

## Publication

After the release PR is merged, release-please creates a version tag and a draft GitHub Release.
The workflow checks out that tag, validates its version, runs `npm run verify` on Node.js 22 with Chromium, and packages the rebuilt plugin.
The generated build includes the tagged commit hash, not the potentially newer head of `main`.
Existing Verify CI remains responsible for Linux, Windows, and macOS checks before merge.
Host-source-dependent geometry tests can skip when a Hermes product checkout is unavailable on the runner.

The release assets are `plugin.js`, `hdes-v<version>.zip` containing `hdes/plugin.js`, and `SHA256SUMS` covering both downloads.
The publication job downloads the prepared artifact, validates checksums, uploads the files, downloads them again, checks their bytes, and only then publishes the release.
It does not check out or execute project code with its write token.
No npm publication or Desktop installation occurs.
No project license has been selected; the existing bundled third-party license notices are retained in `plugin.js`.
The repository Git installation still follows `main`; release downloads provide a versioned installation alternative.

## Recovery

A build or upload failure leaves the release as a draft, not a published release.
In Actions > Release > Run workflow, choose `main` and enter the existing draft tag to retry packaging that exact commit.
Leaving the tag empty runs normal release management.
Automatic reruns cannot rely on release-please returning `release_created` again, so use this explicit tag input for recovery.

Uploads deliberately refuse to overwrite existing assets.
If an upload partially succeeded, inspect the draft and remove its existing release assets before retrying, or rerun only the failed publication job when no assets were uploaded.
Never move the tag to bypass a failure.
A failure after publication requires inspection of the actual release state; this workflow refuses to overwrite a published release.
