# HDES development

HDES is an opt-in Hermes Desktop plugin built on the public Desktop Plugin SDK.
Preserve the plugin ID `hdes` and the name `Hermes Desktop Enhancement Suite`.

## Working boundaries

- Write code comments and repository documentation in English.
- Put each full Markdown sentence on its own physical line.
- Edit source in `src/` and regenerate build artifacts in `hdes/` through the build scripts.
  Do not hand-edit generated files or write artifacts to `dist/`.
- Installation into a live Desktop, commits, and pushes require an explicit user request.

## Development workflow

1. Establish the requested behavior before implementing an enhancement.
   Read [documented behavior](README.md#usage) for existing features and [feature contracts](docs/architecture.md#enhancements) when adding or changing registration, persistence, or cleanup.
   Proceed when the intended behavior and acceptance criteria are explicit.
2. Implement through public SDK APIs, native SDK controls, and host theme tokens.
   Keep private app imports and React internals out of the implementation.
   Each enhancement must be independently disposable, with tests covering cleanup on disable and reload.
3. Run `npm run verify` and resolve failures before reporting completion.
   For layout changes, also apply the [layout acceptance criteria](docs/architecture.md#scope-and-acceptance) and use the [Chromium fixture workflow](docs/architecture.md#optional-chromium-geometry-tests).
4. Report what changed, which checks passed, and which acceptance criteria remain unverified.
   Label fixture results separately from real Electron rendering and live plugin activation.
