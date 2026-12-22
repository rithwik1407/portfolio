import { defineConfig, devices } from "@playwright/test";

const env = { NEXT_PUBLIC_API_URL: "http://localhost:8000", NEXT_PUBLIC_SITE_URL: "http://localhost:3000" };
const python = process.env.PYTHON ?? "python";

/** Runs the production build against the real API with SQLite and no model key. */
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: "http://localhost:3000",
    trace: "retain-on-failure",
    launchOptions: {
      executablePath: process.env.CHROME_PATH,
      args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
    },
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  webServer: [
    { command: "npm run start", url: "http://localhost:3000", env, reuseExistingServer: !process.env.CI },
    {
      command: `${python} -m uvicorn app.main:app --port 8000`, cwd: "../backend", url: "http://localhost:8000/ready", reuseExistingServer: !process.env.CI,
      env: { DATABASE_URL: "sqlite:///./e2e.db", GEMINI_API_KEY: "", CORS_ORIGINS: "http://localhost:3000", CHAT_RATE_LIMIT_PER_MINUTE: "500", CHAT_RATE_LIMIT_PER_DAY: "5000" },
    },
  ],
});
