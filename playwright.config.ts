import { defineConfig, devices } from '@playwright/test';

// The built app (as GitHub Pages serves it), in demo mode or against the simulated pedal (e2e/fake-pedal.ts): no pedal
// needed. `npm run screenshots` renders the README's screenshots into docs/screenshots/.
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: { baseURL: 'http://localhost:4173/', trace: 'retain-on-failure' },
  webServer: {
    command: 'npm run build && npm run preview -- --port 4173 --strictPort',
    url: 'http://localhost:4173/',
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    { name: 'e2e', testMatch: /(editor|editing|arrange|pedal|features)\.spec\.ts/, use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    // The Android app (android/): the same pedal tests through its USB bridge, plus its own (android-bridge.spec.ts).
    { name: 'android', testMatch: /(editing|arrange|pedal|android-bridge|android-es|android-live|android-knob)\.spec\.ts/, use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } } },
    { name: 'phone', testMatch: /phone\.spec\.ts/, use: { ...devices['Pixel 7'] } },
    { name: 'screenshots', testMatch: /screenshots\.spec\.ts/, use: { ...devices['Desktop Chrome'], viewport: { width: 1920, height: 1080 } } },
  ],
});
