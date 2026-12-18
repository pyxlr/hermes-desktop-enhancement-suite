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

This task supplies preferences only.
Task `t_9c038635` owns applying them to project name text and verifying native typography, themes, states, long names and cleanup.
That integration must omit each CSS declaration when its value is `null`, rather than freezing today's font size, weight or color.
In particular, `color: null` must preserve native theme and state-dependent colors.
Folder icons, chat titles and other sidebar text must remain outside the selectors.
Do not install this intermediate settings-only build into a live Desktop.
The repository's explicit installation boundary remains in force.

## Verification

`node --experimental-vm-modules --test tests/project-typography.test.mjs tests/plugin.test.mjs` passes 14 focused tests.
The tests cover defaults, validation boundaries, corrupt saved fields, independent persistence/reset across controller recreation, swallowed writes, error isolation and disposal.
The generated artifact test proves the controls are registered in Chats Sidebar and retain their distinct accessible action names.
`npm run verify` passes 162 tests with zero failures or skips when `HERMES_SOURCE_ROOT` and `CHROME_BIN` point to the existing host checkout and Chromium executable.
The syntax gate passes; Node prints only its expected experimental VM Modules warning.

Prepare the existing React fixture and run the browser proof:

```sh
npm run build
node scripts/prepare-navigation-fixture.mjs "$HERMES_SOURCE_ROOT" "$TMPDIR/t_27054e3b-fixture"
node tests/project-typography-browser.mjs "$TMPDIR/t_27054e3b-fixture"
```

The browser proof submits real React forms, checks exact localStorage values, field-specific error associations, a full page reload and an independent size reset.
It uses the shipping generated artifact and real React with native-element substitutes for SDK controls.
It does not establish production SDK styling, live Electron activation or applied project name typography.
