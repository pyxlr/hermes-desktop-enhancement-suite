# Project name typography preferences

## Settings and persistence

The existing HDES settings page exposes three independent fields under **Chats Sidebar > Project names**.
Each field uses its own Apply button, validation error and Hermes default reset.
Editing a draft does not change saved settings until Apply succeeds.
A blank field or reset persists `null`, which means no typography override.
Missing or invalid saved fields resolve independently to `null` without rewriting storage on startup.
A valid sibling preference remains effective when another saved field is corrupt.

| Field | Exported key | Stored value | Validation |
| --- | --- | --- | --- |
| `size` | `PROJECT_FONT_SIZE_KEY = 'project-font-size.v1'` | Number or `null` | 8-20 CSS px, decimals including comma input |
| `weight` | `PROJECT_FONT_WEIGHT_KEY = 'project-font-weight.v1'` | Number or `null` | 100-900 in steps of 100 |
| `color` | `PROJECT_FONT_COLOR_KEY = 'project-font-color.v1'` | String or `null` | Six-digit `#RRGGBB`, normalized to lowercase |

The numeric parsers reuse the existing tab typography constraints.
The color format follows the existing project folder icon color convention.
Plugin-scoped storage expands these keys to `hermes.plugin.hdes.project-font-size.v1`, `hermes.plugin.hdes.project-font-weight.v1` and `hermes.plugin.hdes.project-font-color.v1` in Desktop localStorage.
Every write is read back exactly before publishing the new snapshot.
Rejected input or an unverified write leaves the published preference unchanged and exposes a field-specific error.
Older installations need no migration because no defaults are written during registration.

## Integration contract

`src/features/project-typography.js` exports `createProjectTypography(ctx)` with `getSnapshot`, `getErrors`, `subscribe`, `set(field, value)` and `dispose`.
`getSnapshot()` returns `{ size, weight, color }`, with stable snapshot identity until a state notification.
`src/project-typography-settings.js` renders the native SDK Input and Button controls.
`src/plugin.js` creates one activation-scoped controller, registers disposal and passes it to the existing SettingsPage.

The controller owns one disposable stylesheet targeting only `.portal-sidebar .portal-project-row .portal-project-name`.
`src/plugin.js` mounts it, applies saved values immediately and retains the existing disposal registration.
Verified settings updates change the stylesheet immediately; replacement labels match without an observer.
Each `null` field omits its declaration, preserving native defaults and theme-dependent text colors.
An explicit size also sets label-only `line-height: normal`, because the smaller inherited row line height otherwise clips larger glyphs inside the native overflow-hidden label.
Resetting size removes both declarations without changing weight or color.
Icons, counts, actions, chat titles, agent names, rename inputs and project-like text outside the sidebar remain unchanged.
Disposal removes the stylesheet and prevents further writes and notifications.
Main-sidebar and chat-age typography remain independent.
No project records, native handlers or host state are modified.
The repository's explicit installation boundary remains in force.

## Verification

With explicit `HERMES_SOURCE_ROOT` and `CHROME_BIN`, the focused project suite passes seven tests and `npm run verify` passes 173 tests on base revision `f11ffae25485e3f14b42b0ce280a86fe133bc339`, with zero failures, cancellations or skips.
The tests cover defaults, validation boundaries, corrupt saved fields, independent persistence/reset across controller recreation, swallowed writes, error isolation and disposal.
The native CSS matrix covers Light/Dark, 280/380 px, Default/Slim/Rows, independent fields and resets, maximum size/weight, ellipsis, row containment, hover/active/focus-visible, open/selected/working attributes, token updates and replacement labels.
Unaffected text, icons, row interaction styling and native click handling remain at baseline values.
Light/Dark screenshots were inspected for glyph clipping and retained ellipsis.
The generated artifact test proves the controls are registered in Chats Sidebar and retain their distinct accessible action names.
JavaScript syntax checks and `git diff --check` pass; Node prints only its expected experimental VM Modules warning.

Prepare the existing React fixture and run the browser proof:

```sh
npm run build
node scripts/prepare-navigation-fixture.mjs "$HERMES_SOURCE_ROOT" "$TMPDIR/t_27054e3b-fixture"
node tests/project-typography-browser.mjs "$TMPDIR/t_27054e3b-fixture"
```

The browser proof submits real React forms, checks independent computed typography and exact localStorage values, field-specific error associations, a full page reload, independent size reset and activation cleanup.
It uses the shipping generated artifact and real React with native-element substitutes for SDK controls.
When host React dependencies are unavailable, resolve fixture-only dependencies in a scratch directory and pass its node_modules as esbuild nodePaths rather than modifying the live host checkout.
Live Electron activation, production SDK styling, physical gestures, real tooltip mounting and every installed custom theme remain unverified.
The classic shell has no matching project-label contract and remains unchanged.
User-selected colors are literal and can lose contrast after a theme change; reset restores native theme coloring.
