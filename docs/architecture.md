# Architecture

## Delivery

Keep source modules in `src/` and generate one ESM artifact with esbuild.
Only `@hermes/plugin-sdk`, `react`, and `react/jsx-runtime` may remain external imports.
Do not edit generated artifacts manually.
The plugin ID is `hdes`, so the installed directory is also named `hdes`.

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

### Main sidebar typography

`src/features/navigation-typography.js` owns independent `navigation-font-size.v1` and `navigation-font-weight.v1` preferences.
Its disposable stylesheet targets only `.portal-nav-row-label` inside Portal's `[data-slot='global-nav']`.
The size override uses label-only normal line height to keep glyphs within the native navigation row.
Icons, counts, branding, the developer rail and the classic shell retain native typography and geometry.
`src/navigation-typography-settings.js` exposes both fields in Left Sidebar.
Navigation and tab typography share the validators, verified persistence controller and native SDK forms without sharing keys or applied values.
Defaults do not write storage, validation errors belong to individual fields, and failed exact readback cannot apply an override.

### Chats sidebar spacing

`src/features/sidebar-spacing.js` owns the three independent Portal sidebar spacing preferences.
Its disposable stylesheet overrides the native gutter on `.portal-sidebar` and padding only on `.portal-project-chats`, leaving other hierarchy levels and the classic shell unchanged.
Extra vertical spacing uses symmetric block padding on `.portal-session-item`, leaving the native title, row height, selection fill and centered action button unchanged.
The native `WindowedRows` measures the padded item, so changes do not depend on its mount-time cached list gap.
Unset values produce no overrides; validated writes are applied only after exact storage readback.
`src/sidebar-spacing-settings.js` exposes the fields in Chats Sidebar with separate errors and resets.
The vertical-spacing field accepts 0–48 px, including decimal commas, and retains native geometry until a value is applied.

Verified cases for chat-entry spacing:

- Controller tests cover unset defaults without startup writes, decimal input, bounds, corrupt values, exact storage readback, independent resets, restoration and disposal.
- Chromium loads native Portal CSS at 280 and 380 px and checks 0, 12.5 and 48 px against baseline geometry, long-title ellipsis, selected-row styling, action alignment, last-row clicks and scrolling.
- The generated-artifact fixture exercises real React forms, page reload with localStorage and the host's actual 200-row `WindowedRows`, including live spacing changes and scrolling to the last row.
- Navigation and reload wait for the main frame's `load` lifecycle event with a replacement loader ID before evaluating React readiness.
- A delayed HTTP-response regression test verifies completed replacement documents on navigation, reload and subsequent navigation without assertion or whole-test retries.
- These are isolated browser proofs, not live Electron activation or installation checks.

Acceptance evidence from the integrated build:

| Case | Executed proof | Result |
| --- | --- | --- |
| Missing preference | Controller starts without writes or CSS overrides; native CSS geometry provides the baseline | Passed |
| Visible changes and bounds | Native CSS at 280/380 px compares 0, 12.5 and 48 px; generated-artifact forms apply decimal commas | Passed |
| Reload persistence | Actual page reload restores the field and padded virtualized row height from localStorage | Passed |
| Invalid input | Rendered form rejects -1, 49, Infinity, NaN, exponent notation, trailing units and whitespace; saved value and measured row height remain unchanged | Passed |
| Error accessibility and recovery | Invalid draft remains editable; aria-invalid and described error belong only to rowSpacing; a valid submission removes the error | Passed |
| Corrupt storage and failed writes | Controller falls back per field and refuses unverified writes | Passed |
| Long and selected titles | Native CSS preserves ellipsis, title width/font, row height, selection fill and action alignment at both widths | Passed |
| Clicks and scrolling | Native CSS last-row click and scroll assertions; actual host 200-row WindowedRows reaches and clicks row 199 at 48 px and remains reachable at 0 px | Passed |
| Unrelated UI and cleanup | Outside/classic geometry remains unchanged; independent field resets and disposal restore baseline geometry | Passed |
| Visual fixture inspection | Default and 48 px screenshots show a readable spacing field, separate Apply/reset controls, single-line truncated titles and a visible scrollbar | Passed in isolated fixture |

`npm run verify` with explicit `HERMES_SOURCE_ROOT` and `CHROME_BIN` passes 156 tests with zero failures or skips.
Three fresh runs of `tests/sidebar-spacing-browser.mjs` pass without whole-test retries after the additional invalid-input assertions.
The browser fixture uses the generated integrated artifact, real React, native Portal CSS and the host virtualizer, but substitutes native HTML elements for SDK controls and synthetic row content.
The screenshot check therefore does not establish production SDK styling or live Electron activation.
Physical pointer gestures, nested branch geometry, compact/touch layouts and Windows/WSL installation remain unverified by this QA phase.
The downstream installation task must verify installed artifact identity and live activation separately.

### Chat age typography

`src/features/chat-age-typography.js` owns `chat-age-font-weight.v1` through plugin-scoped `ctx.storage`.
It reuses the tab typography validator for numeric weights from 100 to 900 in steps of 100.
The parser rejects non-string/non-number values before conversion to prevent corrupt arrays from becoming valid weights.
A null value produces no CSS override, so absence and corrupt storage retain the host's native typography without startup writes.
The disposable stylesheet targets only `.portal-sidebar .portal-session-meta time`, matching the age node in native `simplified-session-list.tsx`.
Agent labels and live status are siblings, not targets; classic, Inbox, group-chat and unrelated time elements remain unchanged.
`src/chat-age-typography-settings.js` uses the public SDK Select components in Chats Sidebar and applies each selection only after exact storage readback.
Controller tests cover supported weights, absence, invalid input, corrupt storage, failed writes, reload and disposal.
`tests/chat-age-typography-browser.mjs` exercises the generated artifact with native Portal CSS, real React and Radix Select, checking isolated weight changes, long-title ellipsis and fixed row height at 280 and 380 px.
Run it against the isolated navigation fixture with `node tests/chat-age-typography-browser.mjs http://127.0.0.1:8766`.
The fixture substitutes SDK control wrappers and synthetic row content; it does not prove live Electron activation or installation.

### Inbox

`src/features/inbox/controller.js` owns opt-in persistence and the entire Inbox lifetime.
The build appends the adapted Dynamic Sidebar modules in their existing lexical scope, preserving the admission and attention algorithms without duplicating them.
The pinned QueryObserver vendor file remains byte-identical to the original and uses the host QueryClient.
Original and TanStack MIT notices are embedded in the shipping artifact.
HDES uses its own storage, DOM markers, events, query keys and runtime-disposal key.
No state is migrated from other plugins; existing decisions remain in those namespaces.
The native Portal section layout is preserved; classic Pinned/Sessions retains disclosure-dependent dynamic alignment.
Disabling Inbox destroys the data observer and activity subscriptions as well as DOM, styles and timers.
Cross-window reads are rebased and writes verified, but the SDK has no atomic compare-and-swap operation.

## Scope and acceptance

The navigation-spacing controller is scoped to one plugin activation and shared with its settings page.
It overrides only collapsed redesign geometry through an owned stylesheet, using `:has()` to keep the host's rail-width token aligned with the painted rail.
Expanded navigation, live dragging, and the classic shell fall through to native geometry.
The native window-control clearance remains a minimum width.
Disable removes the stylesheet without changing native settings or DOM ownership.
Preference writes are checked by readback before applying new geometry.
Do not install or enable repository builds in the running Desktop without a separate request.

For each future enhancement, verify the generated artifact, settings persistence, disable cleanup, and hot reload.
For layout changes, also test both shells, interface modes, small windows, and long content.
Record real Desktop verification separately from fixture-based tests.

## Optional Chromium geometry tests

These tests require a Hermes source checkout with its existing React dependencies, and the `agent-browser` CLI.
They are separate from the dependency-light default test suite.
Pass an explicit host checkout and scratch output directory; do not prepare the fixture in a live Desktop plugin folder.

```sh
npm run build
node scripts/prepare-navigation-fixture.mjs "$HERMES_SOURCE_ROOT" "$TMPDIR/hdes-navigation"
python3 -m http.server 8766 --bind 127.0.0.1 --directory "$TMPDIR/hdes-navigation"
```

In another terminal, run:

```sh
node tests/navigation-browser.mjs http://127.0.0.1:8766
```

Run the other `tests/*-browser.mjs` files against the same URL, for example `node tests/session-project-drop-browser.mjs http://127.0.0.1:8766`.
The fixture uses actual host rail CSS, real React, synthetic navigation content, and native-element substitutes for SDK controls.
The generated `host-tabs.css` carries the host design tokens, zone tab strip, and single-tab pill CSS; only the tab typography test loads it, together with restated Tailwind utilities of the tab components.
The project drop fixture renders the host's own Radix context menu with the native session-row, project-folder and Move to project contracts.
It is not a full Desktop E2E test.
For the main sidebar typography check, run `node tests/navigation-typography-browser.mjs <scratch output directory>` with `CHROME_BIN` set when needed.
This test serves the prepared fixture itself and checks rendered forms, native rail CSS, minimum and maximum sizes, independent resets, persistence, narrow settings layout and disposal.
If the host checkout lacks dependencies, install fixture-only React, React DOM, Radix UI and TanStack React Virtual in the scratch directory and pass that directory as esbuild `nodePaths` when bundling the prepared entry.
Do not add fixture dependencies to the shipping plugin or modify the live Desktop checkout.