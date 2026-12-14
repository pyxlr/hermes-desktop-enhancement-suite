import { jsx } from 'react/jsx-runtime';
import { PLUGIN_ID, PLUGIN_NAME } from './metadata.js';
import { SettingsPage } from './settings.js';
import { features } from './features/index.js';
import { startFeatures } from './runtime.js';

export default {
  id: PLUGIN_ID,
  name: PLUGIN_NAME,
  defaultEnabled: false,
  register(ctx) {
    if (typeof ctx.registerSettingsPage !== 'function') {
      throw new Error('HDEP requires the Hermes Desktop plugin settings-page API.');
    }
    ctx.registerSettingsPage({
      id: 'settings',
      title: 'HDEP',
      render: () => jsx(SettingsPage, {}),
    });
    startFeatures(ctx, features);
  },
};
