import { defineConfig, devices } from "@playwright/test";

const local = "http://127.0.0.1:8766";
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? local;

export default defineConfig({
  testDir: "tests",
  testMatch: "**/*.spec.mjs",
  timeout: 90_000,
  expect: { timeout: 30_000 },
  reporter: "list",
  use: { baseURL },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        launchOptions: {
          args: [
            "--use-gl=angle",
            "--use-angle=swiftshader",
            "--enable-unsafe-swiftshader",
          ],
        },
      },
    },
  ],
  webServer: process.env.PLAYWRIGHT_BASE_URL
    ? undefined
    : {
        command: "python3 -m http.server 8766 --bind 127.0.0.1",
        url: local,
        stdout: "ignore",
        stderr: "ignore",
      },
});
