# Hermes Desktop Enhancement Plugin

<p>
  <img src="assets/readme/hero.svg" width="100%" alt="HDEP: configurable navigation spacing for Hermes Desktop, built from source into one plugin.js file.">
</p>

HDEP is a standalone community plugin for bringing configurable GUI changes to Hermes Desktop's redesigned interface.
It targets the interface introduced with Hermes 1.x and uses the public Desktop Plugin SDK rather than modifying Hermes source.

[Get started](#get-started) · [Current scope](#current-scope) · [Development](#development) · [Architecture](docs/architecture.md)

> [!IMPORTANT]
> **Foundation stage, not a finished customization toolkit.**
> HDEP currently provides configurable horizontal spacing for the collapsed navigation.
> Colors, typography, vertical spacing, and expanded navigation remain unchanged.
> The plugin is opt-in; compatibility with a specific Hermes 1.x release is not yet verified in Desktop.

## Current scope

**Available now**

- An HDEP page under **Settings > Plugins** with a navigation-spacing control and reset action.
- Configurable extra horizontal padding per side, saved locally and applied immediately.
- Independent feature registration with reverse-order cleanup and rollback on initialization failure.
- One generated `plugin.js` file, with no build tools needed in the installed copy.
- Tests of the generated artifact and runtime lifecycle, plus CI configuration for Linux, Windows, and macOS.

**Not implemented yet**

Other GUI enhancements and their configuration.
There is no published release or verified before-and-after GUI showcase.

## Get started

### 1. Build and verify

From this checkout, using Node.js 22 or newer:

```sh
npm ci
npm run verify
```

The output is **`dist/hdep/plugin.js`**.
The build bundles HDEP's source modules; Hermes supplies React at runtime.

### 2. Install on the Desktop computer

Find the plugin folder belonging to the actual Hermes Desktop installation, then copy the built file into this structure:

```text
<desktop-plugin-root>/
└── hdep/
    └── plugin.js
```

The directory must be named `hdep`, matching the plugin ID.

> [!NOTE]
> Install where the Desktop app runs, not where its agent backend runs.
> A Windows Desktop connected to WSL does not load plugins from the WSL backend's filesystem.

### 3. Enable HDEP

Rescan the plugin inventory or run **Reload desktop plugins** if HDEP has not appeared.
Enable **Hermes Desktop Enhancement Plugin**, then open **Settings > Plugins > HDEP**.
Set **Horizontal padding per side (px)** to a value between 0 and 24, then choose **Apply**.
Start with **4 px** for a compact rail.
The value is extra padding around the unchanged icon button, not the full distance from the glyph to the rail edge.
Choose **Hermes default** to restore native geometry.
The default is unchanged until you explicitly save a custom value.
Native window controls can impose a minimum rail width, particularly on macOS.

HDEP is disabled by default and requires the host's `registerSettingsPage` API.
To remove it, disable HDEP and delete only its `hdep` directory from the Desktop plugin folder.

## Development

```text
src/
├── plugin.js          Plugin entry point
├── metadata.js        Stable identity: hdep
├── settings.js        Native settings page
├── runtime.js         Feature initialization and cleanup
└── features/          Future GUI enhancements
scripts/               Build and syntax checks
tests/                 Artifact and lifecycle tests
dist/hdep/plugin.js    Generated installable file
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

## Verification boundaries

Local verification covers plugin identity, opt-in registration, settings-page output, validation, persistence failures, and cleanup success and failure paths.
The tests execute the built file with a minimal React substitute and a plugin-context fixture.
Additional isolated Chromium tests use current Hermes navigation CSS and real React, with SDK controls substituted by native elements.
They cover collapsed geometry, unchanged vertical spacing, expanded and dragging states, native window clearance, classic-shell fallback, reload, reset, and cleanup.
These tests do **not** prove Electron rendering, live activation, or compatibility across Hermes releases.
The cross-platform CI workflow is configured, not yet a published CI result.

HDEP makes no network requests and accesses no filesystem at runtime.
The navigation preference is stored through plugin-scoped `ctx.storage`; native Hermes settings are not rewritten.
Desktop plugins run with renderer authority and are **not sandboxed**.
Review a plugin's source before enabling it.

## Project notes

- [Hermes Desktop Plugin SDK](https://hermesagent.com/docs/developer-guide/desktop-plugin-sdk)
- [HDEP architecture and extension rules](docs/architecture.md)

HDEP is an independent community project, not an official Nous Research plugin.
No project license has been selected yet.
