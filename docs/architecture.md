# Architecture

## Delivery

Keep source modules in `src/` and generate one ESM artifact with esbuild.
Only `@hermes/plugin-sdk`, `react`, and `react/jsx-runtime` may remain external imports.
Do not edit generated artifacts manually.
The plugin ID is `hdep`, so the installed directory is also named `hdep`.

## Enhancements

Add each enhancement as a module in `src/features/` and register it through the feature list.
A feature exposes `register(ctx)` and may return a cleanup function.
The runtime runs returned cleanup functions in reverse registration order, once per activation.
Initialization failure cleans up previously initialized features.
The host owns settings-page contributions and removes them on disable or reload.

Keep configuration in plugin-scoped `ctx.storage` when a feature actually needs persistence.
Do not add speculative preferences or write defaults during registration.
Use public SDK APIs before considering DOM or CSS overrides.
Any injected styles, attributes, subscriptions, or observers must have explicit cleanup.
Keep layout behavior independent of color themes unless the feature explicitly changes colors.
Use the host's theme tokens instead of hardcoded colors.

## Scope and acceptance

The initial feature list is empty.
The settings page reports that state without exposing nonfunctional controls.
Do not install or enable repository builds in the running Desktop without a separate request.

For each future enhancement, verify the generated artifact, settings persistence, disable cleanup, and hot reload.
For layout changes, also test both shells, interface modes, small windows, and long content.
Record real Desktop verification separately from fixture-based tests.
