import { jsx } from 'react/jsx-runtime';
import { host } from '@hermes/plugin-sdk';
import { PLUGIN_ID, PLUGIN_NAME, PLUGIN_VERSION, PLUGIN_BUILD } from './metadata.js';
import { SettingsPage } from './settings.js';
import { features } from './features/index.js';
import { startFeatures } from './runtime.js';
import { createNavigationTypography } from './features/navigation-typography.js';
import { createNavigationSpacing } from './features/navigation-spacing.js';
import { createNavigationHover } from './features/navigation-hover.js';
import { mountNavigationPin } from './features/navigation-pin.js';
import { createSessionShiftPin } from './features/session-shift-pin.js';
import { createChatNewIcon } from './features/chat-new-icon.js';
import { createPinnedChatDetails } from './features/pinned-chat-details.js';
import { createSessionProjectDrop } from './features/session-project-drop.js';
import { createTabTypography } from './features/tab-typography.js';
import { createDynamicInbox } from './features/inbox/controller.js';
import { createSidebarSpacing } from './features/sidebar-spacing.js';
import { createProjectIconColor } from './features/project-icon-color.js';
import { createProjectTypography } from './features/project-typography.js';
import { createChatAgeTypography } from './features/chat-age-typography.js';

export default {
  id: PLUGIN_ID,
  name: PLUGIN_NAME,
  version: PLUGIN_VERSION,
  build: PLUGIN_BUILD,
  defaultEnabled: false,
  register(ctx) {
    if (typeof ctx.registerSettingsPage !== 'function') {
      throw new Error('HDES requires the Hermes Desktop plugin settings-page API.');
    }
    const navigation = createNavigationSpacing(ctx);
    ctx.onDispose(() => navigation.dispose());
    navigation.mount(document);
    const navigationTypography = createNavigationTypography(ctx);
    ctx.onDispose(() => navigationTypography.dispose());
    navigationTypography.mount(document);
    const hover = createNavigationHover(ctx);
    ctx.onDispose(() => hover.dispose());
    hover.mount(document);
    ctx.onDispose(mountNavigationPin(document, hover));
    const shiftPin = createSessionShiftPin(ctx);
    ctx.onDispose(() => shiftPin.dispose());
    shiftPin.mount(document);
    const newChatIcon = createChatNewIcon(ctx);
    ctx.onDispose(() => newChatIcon.dispose());
    newChatIcon.mount(document);
    const pinnedDetails = createPinnedChatDetails(ctx, host);
    ctx.onDispose(() => pinnedDetails.dispose());
    pinnedDetails.mount(document);
    const sessionProjectDrop = createSessionProjectDrop(ctx, host);
    ctx.onDispose(() => sessionProjectDrop.dispose());
    sessionProjectDrop.mount(document);
    const tabTypography = createTabTypography(ctx);
    ctx.onDispose(() => tabTypography.dispose());
    tabTypography.mount(document);
    const inbox = createDynamicInbox(ctx);
    ctx.onDispose(() => inbox.dispose());
    inbox.mount(document);
    const sidebarSpacing = createSidebarSpacing(ctx);
    ctx.onDispose(() => sidebarSpacing.dispose());
    sidebarSpacing.mount(document);
    const projectIconColor = createProjectIconColor(ctx);
    ctx.onDispose(() => projectIconColor.dispose());
    projectIconColor.mount(document);
    const projectTypography = createProjectTypography(ctx);
    ctx.onDispose(() => projectTypography.dispose());
    projectTypography.mount(document);
    const chatAgeTypography = createChatAgeTypography(ctx);
    ctx.onDispose(() => chatAgeTypography.dispose());
    chatAgeTypography.mount(document);
    ctx.registerSettingsPage({
      id: 'settings',
      title: 'HDES',
      render: () => jsx(SettingsPage, {
        navigation, navigationTypography, hover, shiftPin, newChatIcon, pinnedDetails, sessionProjectDrop, tabTypography, inbox, sidebarSpacing, projectIconColor, projectTypography, chatAgeTypography,
      }),
    });
    startFeatures(ctx, features);
  },
};