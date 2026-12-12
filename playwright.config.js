const { defineConfig } = require('@playwright/test');

const baseURL = 'http://127.0.0.1:8011';
module.exports = defineConfig({
  testDir: './playtests',
  workers: 2,
  use: { baseURL, actionTimeout: 6000 },
  projects: [
    { name: 'webkit', use: { browserName: 'webkit' } },
    { name: 'touch', use: {
      browserName: 'webkit', hasTouch: true, isMobile: true,
      viewport: { width: 390, height: 844 }, deviceScaleFactor: 2
    } },
    { name: 'chromium', use: { browserName: 'chromium' } }
  ],
  webServer: {
    // Byte-range requests matter for inline video playback in WebKit.
    command: 'serve . -l tcp://127.0.0.1:8011 --no-clipboard --no-port-switching --no-request-logging',
    url: baseURL, reuseExistingServer: !process.env.CI
  }
});
