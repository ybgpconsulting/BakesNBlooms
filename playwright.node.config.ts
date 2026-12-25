import base from './playwright.config';

/** The same browser tests against the Node server that runs on Hostinger, instead of the Cloudflare Worker. */
const webServer = Array.isArray(base.webServer) ? base.webServer[0] : base.webServer!;

export default {
  ...base,
  webServer: { ...webServer, env: { ...webServer.env, E2E_SERVER: 'node' }, reuseExistingServer: false },
};
