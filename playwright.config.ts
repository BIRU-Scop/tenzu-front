import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  // e2e/utils/database/ holds a Vitest unit test: its *.spec.ts matches the projects below.
  testIgnore: "e2e/utils/**",

  // Serial: the tests share one storageState and a refresh token is single-use.
  fullyParallel: false,
  workers: 1,

  forbidOnly: !!process.env["CI"],

  retries: process.env["CI"] ? 2 : 0,

  reporter: "html",

  use: {
    baseURL: "https://local-tenzu.biru.ovh",

    trace: "on-first-retry",
  },
  projects: [
    // tenzu is restored from the template here.
    { name: "database", testMatch: /database\.setup\.ts/, teardown: "database teardown" },
    { name: "database teardown", testMatch: /database\.teardown\.ts/ },
    { name: "setup", testMatch: /auth\.setup\.ts/, dependencies: ["database"] },
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        storageState: "playwright/.auth/user.json",
      },
      dependencies: ["setup"],
    },
  ],
  webServer: {
    command: "npm run start",
    url: "https://local-tenzu.biru.ovh",
    reuseExistingServer: !process.env["CI"],
  },
});
