# Hermes Desktop Enhancement Suite

HDES adds navigation spacing, hover expansion, Shift-click chat pinning, a New chat header control, configurable pinned chat details, dragging chats into project folders, and tab bar text size and weight to Hermes Desktop's redesigned interface.
It is an opt-in community plugin that uses the public Desktop Plugin SDK without patching Hermes source.

[Features](#features) · [Install](#install) · [Usage](#usage) · [Development](#development)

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
| New chat header control | Combines New chat with the native agent picker on its right when multiple agents are available | Disabled |
| Pinned chat details | Independently shows agent and machine labels, with optional native agent artwork | Labels enabled; artwork disabled |
| Drag chats into projects | Moves a sidebar chat dropped on a project folder of its agent through the native Move to project action | Disabled |
| Main sidebar text | Independently sets font size and weight of main navigation labels | Hermes default |
| Tab bar text | Independently sets the font size and weight of tab titles | Hermes default |
| Dynamic Inbox | Verified working chats, Settle, Undo and Snooze above the native sidebar lists | Disabled |
| Chats sidebar spacing | Independently sets content padding, project chat indentation and extra vertical spacing between chat entries | Hermes default |
| Default project folder icon color | Sets a fallback for project icons without an individual color | Disabled |
| Chat age font weight | Changes only the age after native Portal chat titles | Hermes default |

Controls live under **Settings > Plugins > HDES**.
Preferences use plugin-scoped local storage; the sidebar pin is temporary for the current activation.
Disabling or reloading the plugin removes its injected UI, styles, and event handlers.

Navigation spacing leaves colors, typography, icon size, and vertical spacing unchanged.
Spacing overrides leave expanded navigation and live dragging at native geometry.
The classic shell is not a customization target.
There is no verified before-and-after Desktop showcase yet.

## Install

Requires Hermes Desktop with the [Desktop Plugin SDK](https://hermes-agent.nousresearch.com/docs/developer-guide/desktop-plugin-sdk) and a writable local plugin folder.
Install on the computer running Desktop, not only on a remote agent backend.
No Node.js or build tools are needed for the Git installation; Hermes supplies React and the Plugin SDK at runtime.

### Install directly from Hermes Desktop

1. Open **Capabilities > Plugins > Install plugin**.
2. Choose **Install from Git** if the dialog offers a source selection, then paste this exact repository subdirectory:

   ```text
   pyxlr/hermes-desktop-enhancement-suite/hdes
   ```

3. Review the repository, select the Desktop component, and confirm the installation.
4. Enable **Hermes Desktop Enhancement Suite** under **Capabilities > Plugins**.
5. Open **Settings > Plugins > HDES** to configure its enhancements.

Keep the `/hdes` suffix: it selects the directory containing the built `plugin.js` and preserves the `hdes` installation folder matching the plugin ID.
Do not paste a GitHub `/blob/.../plugin.js` page URL.
This Git installation follows the repository's default branch, `main`; it is not pinned to a tagged release.
HDES is disabled by default and requires the host's `registerSettingsPage` API.
If HDES does not appear, rescan the plugin inventory or use **Reload desktop plugins** where supported.

### Manual installation from source

For development or Desktop builds without Git installation, use Node.js 22 or newer and npm in the source checkout:

```sh
npm ci
npm run verify
```

Copy the generated `hdes/plugin.js` into the plugin folder belonging to your Hermes Desktop installation:

```text
<desktop-plugin-root>/
└── hdes/
    └── plugin.js
```

The directory must be named `hdes`, matching the plugin ID.
Enable HDES and configure it as described above.

> [!NOTE]
> Install where the Desktop app runs, not where its agent backend runs.
> A Windows Desktop connected to WSL does not load plugins from the WSL backend's filesystem.

## Usage

### Set project folder icon color

To set an individual color, right-click a project folder in the Chats sidebar or open its **⋯** menu, then choose **Appearance** and a color.
Hermes owns and persists those per-project choices.
Under **Chats Sidebar > Default project folder icon color**, optionally choose a fallback color for projects without an individual color.
Individual project colors always take priority; the plugin does not modify project data.
Disabling the switch restores native colors while preserving the selection.
Choose **Hermes default** to disable the override and clear the selected color.

### Adjust chat age font weight

Under **Chats Sidebar > Chat age font weight**, choose **Hermes default** or a weight from **100** to **900** in steps of 100.
The selection applies immediately and persists locally through the existing plugin settings storage.
Only age labels after native Portal chat titles change; titles, agent labels, live status and other sidebar elements retain their typography.
Missing or invalid stored values use the native weight without rewriting existing preferences.
Choose **Hermes default** to restore the native weight; disabling HDES also removes the override while retaining the selection.

### Adjust chats sidebar spacing

Under **Chats Sidebar > Chats sidebar spacing**, set **Sidebar padding per side (px)** to change both outer content edges of the Portal chats sidebar.
Set **Project chat indentation (px)** to change the extra indentation of chats inside a project folder without changing other hierarchy levels.
Set **Extra vertical spacing between chat entries (px)** to add space between native chat rows, including pinned and project chats.
Titles, selection styling and row actions retain their native geometry; the classic sidebar stays unchanged.
All three values accept 0–48 px, including decimal commas, and are saved independently after **Apply**.
Leave a field blank or choose its **Hermes default** button to restore native spacing.
These options do not require Dynamic Inbox to be enabled and do not change its admission or attention behavior.

### Adjust navigation spacing

Set **Horizontal padding per side (px)** to a value between 0 and 24, then choose **Apply**.
Start with **4 px** for a compact rail.
The value is extra padding around the unchanged icon button, not the full distance from the glyph to the rail edge.
Choose **Hermes default** to restore native geometry.
Native window controls can impose a minimum rail width, particularly on macOS.

### Adjust main sidebar text

Under **Left Sidebar > Main sidebar text**, set **Main sidebar font size (px)** from 8 to 20 or **Main sidebar font weight** from 100 to 900 in steps of 100, then choose its **Apply** button.
Sizes accept decimal commas.
Each value applies immediately and is saved independently in plugin-scoped storage.
Leave a field blank or choose its **Hermes default** button to restore only that value.
Both fields start with native defaults, and invalid input leaves the applied typography unchanged.
Only the redesigned main navigation labels change, including plugin navigation entries.
Icons, unread counts, the Hermes brand, Chats Sidebar and classic shell remain unchanged.
Large sizes may truncate long labels earlier; disabling or reloading HDES removes the stylesheet.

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
When Hermes exposes an agent picker, HDES displays its agent icon immediately to the right of New chat.
The two controls share a background and outer frame, with separate click targets and no gap between them.
Left-click the agent icon to open Hermes's native agent dropdown.
Selecting an agent starts a new chat with that agent immediately, just like the original picker; it does not change the target of the next New chat click.
The original row no longer occupies space, and the native picker retains its artwork, accessible label, and keyboard behavior.
Without an agent picker, only the New chat icon appears.
Use **New chat icon background color** to choose a custom background; when the controls are combined, the color applies to both halves.
Choose **Hermes default** to restore the native theme colors.
The option is disabled by default; disabling or unloading HDES restores the original row.

### Pinned chat details

Under **Chats Sidebar**, use **Show agent on pinned chats** and **Show machine on pinned chats** independently.
Both options are on by default and are saved locally.
Turning both off leaves the title and timestamp without an empty separator.
HDES preserves native chat actions and updates the displayed details when Hermes replaces or updates a row.
Machine names are shown only when Hermes supplies them; HDES does not infer machine identity.
Unpinned rows and classic layouts remain unchanged, and unloading HDES restores the native labels.
Enable **Show agent logo instead of name** to replace the name with the matching agent's current sidebar artwork.
The option is off by default and works independently of **Show agent on pinned chats**.
Renamed agents are matched through the native agent roster while preserving their machine scope.
The logo retains the agent name as its tooltip and accessible label; the machine remains independently configurable.
When matching sidebar artwork is absent or ambiguous, HDES keeps the name rather than showing another machine's agent logo.

### Drag chats into project folders

Under **Chats Sidebar**, enable **Drag chats into project folders**.
Drag a chat row from an agent's list onto one of that agent's project folders and release it there.
While you drag, a valid folder shows a solid outline, the chat's current folder a thin dashed outline, and an invalid folder a dimmed dashed outline.
HDES moves the chat through the row's native **Move to project** action, so Hermes keeps its owner routing, success message, Undo button and error messages.
HDES opens the native menu with its contents hidden, selects the folder, and lets the menu close again.
Dropping a chat on its current folder, outside any folder, or after pressing Escape changes nothing.
HDES refuses with an error notification any drop on another agent's folder, on a folder whose name another folder of the same agent shares, or while a move is still in progress.
Dropping a pinned chat on a folder is refused the same way, and unsent drafts are ignored; use the chat context menu for them.
Dragging works with a mouse or pen; keyboard and touch users keep the native **Move to project** menu.
When the native action is unavailable or does not respond within 1.5 seconds, HDES shows an error notification and the reason in its settings rather than writing project membership itself.
HDES does not cancel native chat dragging, list reordering, project folder reordering, tab dragging or file drops; it acts only when a chat is released over a project folder.
The option is disabled by default; disabling or unloading HDES removes its listeners, outlines and styles.

> [!NOTE]
> This feature has only been exercised in the Chromium fixture, not in a live Hermes Desktop.
> Whether a drop near a folder's edge also triggers Hermes's native list reordering is not verified.
> Whether the hidden native menu stays invisible through its closing animation is not verified; it may briefly appear.

### Tab bar text

Under **Chat > Tab bar text**, enter a **Tab font size (px)** from 8 to 20 or a **Tab font weight** from 100 to 900 in steps of 100, then choose **Apply**.
The new value applies immediately to the titles of active and inactive tabs, including vertical tabs and the single-tab title pill.
Tab icons, agent avatars, close buttons, sidebar and chat text keep their native typography.
Size and weight are saved locally and independently; **Hermes default** next to each field restores only that value.
Invalid input shows an error and leaves the tabs unchanged.
Both fields are empty by default, keeping Hermes's native typography, and unloading HDES removes the override.
Large sizes are not clamped to the tab height, so long titles may truncate earlier.

### Dynamic Inbox

Under **Chats Sidebar**, enable **Enable Dynamic Inbox**.
The Inbox admits verified non-cron work, including active subagents, rather than unread history or merely opened chats.
Admitted chats stay until you settle or snooze them.
Settle removes only Inbox attention and offers Undo for three seconds; it never stops work, deletes, archives or unpins a chat.
Snooze offers 15 minutes, 30 minutes, one hour, three hours or one day, with deadlines surviving reload.
Connection and profile ownership are checked before admission and native-row actions.
Disabling Inbox removes its observers, activity subscriptions, timers, UI and layout styles without erasing attention decisions.
Dynamic Sidebar and Codex Skin keep their own storage; HDES does not import or modify it.
If either plugin's Inbox is mounted, HDES pauses its own Inbox and resumes when the other disappears.
The current Portal sidebar and the classic Pinned/Sessions sidebar are supported, using their native headers and scroll owners.
Classic Pinned/Sessions retain the original dynamic alignment; Portal keeps its own section layout.

## Update or uninstall

To update a Git installation, disable HDES and repeat the Git installation using the same repository subdirectory.
If Hermes reports an existing installation, select the force-reinstall option after reviewing the replacement.
For a manual installation, rebuild and verify the checkout, then replace the installed `hdes/plugin.js` with the new artifact while HDES is disabled.
Reload Desktop plugins and enable HDES again.
Preferences remain in plugin-scoped storage; the temporary sidebar pin resets.

To uninstall, disable HDES and delete only `<desktop-plugin-root>/hdes/`.
Removing the plugin file does not erase its stored preferences.

## Development

Use Node.js 22 or newer and run `npm ci` followed by `npm run verify` in the source checkout.
Inbox behavior tests also require Chrome or Chromium; set `CHROME_BIN` to its executable when it is not installed at a standard system path.
All build artifacts belong in `hdes/`, not `dist/`.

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
They cover navigation geometry, hover timing, sidebar pinning, Shift-click forwarding, New chat split-control geometry, pinned detail visibility and artwork, dragging chats into project folders through the host's Radix menu, native window clearance, classic-shell fallback, reload, reset, and cleanup.
These tests do **not** prove Electron rendering, live activation, or compatibility across Hermes releases.
The optional Chromium setup is documented in the [architecture guide](docs/architecture.md#optional-chromium-geometry-tests).
The CI workflow runs `npm run verify` on Linux, Windows, and macOS; its configuration alone does not prove that a remote run passed.

## Security

HDES accesses no filesystem at runtime.
Inbox reads metadata and live activity through the existing Desktop bridge and host QueryClient, without a separate backend or network client.
HDES preferences use plugin-scoped `ctx.storage`; chat pinning and moving chats into projects remain native Hermes actions.
Desktop plugins run with renderer authority and are **not sandboxed**.
Review a plugin's source before enabling it.

## Project notes

- [Hermes Desktop Plugin SDK](https://hermes-agent.nousresearch.com/docs/developer-guide/desktop-plugin-sdk)
- [HDES architecture and extension rules](docs/architecture.md)
- [Release pull requests, downloads, and repository setup](docs/releases.md)

HDES is an independent community project, not an official Nous Research plugin.
No project license has been selected yet.
