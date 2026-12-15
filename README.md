# Hermes Desktop Enhancement Suite

<p>
  <img src="assets/readme/hdes-banner.svg" width="100%" alt="HDES - Hermes Desktop Enhancement Suite. Navigation spacing, hover expansion, and chat shortcuts. Illustrative navigation, not a product screenshot.">
</p>

HDES adds navigation spacing, hover expansion, and a Shift-click chat-pinning shortcut to Hermes Desktop's redesigned interface.
It is an opt-in community plugin that uses the public Desktop Plugin SDK without patching Hermes source.

[Features](#features) · [Install](#install) · [Usage](#usage) · [Migrate from HDEP](#migrate-from-hdep) · [Development](#development)

> [!IMPORTANT]
> **Early-stage project.**
> HDES targets the redesigned interface introduced with Hermes 1.x.
> The repository includes artifact and browser-fixture tests, but these do not establish compatibility with a specific Desktop release.
> It is not a general-purpose theme or layout editor.

## Features

| Enhancement | What it changes | Default |
| --- | --- | --- |
| Navigation spacing | Extra horizontal padding on each side of the collapsed rail | Hermes default |
| Hover expansion | Opens navigation on hover, with separate expand and collapse delays | Disabled |
| Sidebar pin | Keeps expanded navigation open after mouse leave when hover is enabled | Unpinned |
| Shift-click chat pinning | Forwards Shift + left click on stored chat rows to Hermes's native pin action | Disabled |

Controls live under **Settings > Plugins > HDES**.
Preferences use plugin-scoped local storage; the sidebar pin is temporary for the current activation.
Disabling or reloading the plugin removes its injected UI, styles, and event handlers.

Colors, typography, icon size, and vertical spacing remain unchanged.
Spacing overrides leave expanded navigation and live dragging at native geometry.
The classic shell is not a customization target.
There is no verified before-and-after Desktop showcase yet; the banner is an illustration, not a screenshot.

## Install

### 1. Build and verify

Use Node.js 22 or newer and npm in the source checkout:

```sh
npm ci
npm run verify
```

The output is `hdes/plugin.js`.
Only this generated file is needed in the installed copy; no Node.js or build tools are needed on the Desktop computer.
Hermes supplies React and the Plugin SDK at runtime.

### 2. Install on the Desktop computer

Find the plugin folder belonging to your Hermes Desktop installation, then copy the built file into this structure:

```text
<desktop-plugin-root>/
└── hdes/
    └── plugin.js
```

The directory must be named `hdes`, matching the plugin ID.
If you previously installed HDEP, follow [Migrate from HDEP](#migrate-from-hdep) before enabling HDES.

> [!NOTE]
> Install where the Desktop app runs, not where its agent backend runs.
> A Windows Desktop connected to WSL does not load plugins from the WSL backend's filesystem.

### 3. Enable HDES

Rescan the plugin inventory or run **Reload desktop plugins** if HDES has not appeared.
Enable **Hermes Desktop Enhancement Suite**, then open **Settings > Plugins > HDES**.
HDES is disabled by default and requires the host's `registerSettingsPage` API.

## Usage

### Adjust navigation spacing

Set **Horizontal padding per side (px)** to a value between 0 and 24, then choose **Apply**.
Start with **4 px** for a compact rail.
The value is extra padding around the unchanged icon button, not the full distance from the glyph to the rail edge.
Choose **Hermes default** to restore native geometry.
Native window controls can impose a minimum rail width, particularly on macOS.

### Expand navigation on hover

For automatic expansion, enable **Enable hover expansion**, then choose **Apply hover settings**.
Set **Expand delay (ms)** and **Collapse delay (ms)** independently, from 0 to 10000 ms.
Defaults are 200 ms for expansion and 400 ms for collapse; hover expansion is disabled by default.
Leaving before the expand delay cancels opening, and returning before the collapse delay keeps the navigation open.
Only navigation opened by the hover feature closes automatically; manual expansion stays open.
Keyboard focus inside the navigation prevents automatic collapse until focus leaves.
The feature uses the native toggle button and does not expand compact windows or the classic shell.

### Keep the sidebar open

With hover enabled and the navigation expanded, a pin button appears immediately to the left of Search in its header.
Choose **Pin sidebar** to keep it open after mouse leave, or **Unpin sidebar** to resume automatic collapse.
The active pin uses the theme accent and exposes its state to assistive technology.
This pin controls navigation expansion, not chat pinning.
It resets when hover is disabled or the plugin reloads.

### Pin chats from the sidebar and tabs

Under **Chat pin shortcuts**, enable **Enable chat pin shortcuts**.
Shift + left click forwards sidebar gestures directly to the native redesigned session-row action.
Existing Ctrl-click behavior in the sidebar remains unchanged.
Shift + left click on a chat tab pins or unpins that chat using its native context-menu action.
The shortcut works on the main workspace chat tab and additional session tabs, without activating or dragging them.
While enabled, it replaces native Shift-click range selection for those chat tabs.
Close buttons, non-chat tabs and combined modifiers retain their native behavior.
If another menu is already open, the shortcut does nothing until that menu closes.
The native menu may appear briefly while its pin action is selected.
The option is disabled by default and does not affect individual messages inside a conversation.
The shortcut requires Hermes's native Shift-click row handler.
HDES forwards the gesture rather than implementing its own chat-pinning storage.
The tab shortcut requires a native pin action; unavailable actions are not replaced with a custom storage write.

### New chat icon in the Chats header

Under **Chats Sidebar**, enable **Show new chat as a header icon**.
HDES hides the native New chat text button and adds its icon first in the Chats header, before Read, Filter and Search.
The icon forwards clicks to the native button, preserving Hermes's selected agent and chat creation behavior.
An existing agent picker remains available in its original row.
The option is disabled by default; disabling or unloading HDES restores the original row.

## Migrate from HDEP

The project is now **Hermes Desktop Enhancement Suite (HDES)**.
The plugin ID changed from `hdep` to `hdes`, so Hermes treats it as a separate plugin.

1. Note your existing settings and disable the old HDEP entry.
2. Build HDES and copy `hdes/plugin.js` into `<desktop-plugin-root>/hdes/plugin.js`.
3. Rescan or reload Desktop plugins, then enable **Hermes Desktop Enhancement Suite**.
4. Reapply your preferences under **Settings > Plugins > HDES**.
5. Remove only the old `<desktop-plugin-root>/hdep/` directory when you no longer need it.

Do not enable HDEP and HDES simultaneously; both modify the same UI.
HDES starts with default settings in the separate `hermes.plugin.hdes.*` namespace.
Existing settings under the old namespace are retained but are not automatically imported.

## Update or uninstall

To update, rebuild and verify the checkout, disable HDES, and replace the installed `hdes/plugin.js` with the new artifact.
Reload Desktop plugins and enable HDES again.
Preferences remain in plugin-scoped storage; the temporary sidebar pin resets.

To uninstall, disable HDES and delete only `<desktop-plugin-root>/hdes/`.
Removing the plugin file does not erase its stored preferences.

## Development

```text
src/
├── plugin.js          Plugin entry point
├── metadata.js        Stable identity: hdes
├── settings.js        Native settings page
├── runtime.js         Feature initialization and cleanup
└── features/          Enhancement controllers and registration
scripts/               Build and syntax checks
tests/                 Artifact and lifecycle tests
hdes/plugin.js        Generated installable file
```

Add each enhancement as an independent module in `src/features/`.
Use public SDK APIs, host theme tokens, and explicit cleanup for any styles or observers.
Keep persistence in plugin-scoped storage when a feature needs it.
See the [architecture guide](docs/architecture.md) for the registration contract and acceptance criteria.

| Command | Purpose |
| --- | --- |
| `npm run build` | Bundle the standalone Desktop plugin |
| `npm run check` | Check JavaScript syntax, including the built file |
| `npm test` | Exercise the artifact contract and feature lifecycle after building |
| `npm run verify` | Build, check, and test together |

## Compatibility and verification

Local verification covers plugin identity, opt-in registration, settings-page output, validation, persistence failures, and cleanup success and failure paths.
The tests execute the built file with a minimal React substitute and a plugin-context fixture.
Additional isolated Chromium tests use current Hermes navigation CSS and real React, with SDK controls substituted by native elements.
They cover navigation geometry, hover timing, sidebar pinning, Shift-click forwarding, native window clearance, classic-shell fallback, reload, reset, and cleanup.
These tests do **not** prove Electron rendering, live activation, or compatibility across Hermes releases.
The optional Chromium setup is documented in the [architecture guide](docs/architecture.md#optional-chromium-geometry-tests).
The CI workflow runs `npm run verify` on Linux, Windows, and macOS; its configuration alone does not prove that a remote run passed.

## Security

HDES makes no network requests and accesses no filesystem at runtime.
HDES preferences use plugin-scoped `ctx.storage`; chat pinning remains a native Hermes action.
Desktop plugins run with renderer authority and are **not sandboxed**.
Review a plugin's source before enabling it.

## Project notes

- [Hermes Desktop Plugin SDK](https://hermes-agent.nousresearch.com/docs/developer-guide/desktop-plugin-sdk)
- [HDES architecture and extension rules](docs/architecture.md)

HDES is an independent community project, not an official Nous Research plugin.
No project license has been selected yet.
