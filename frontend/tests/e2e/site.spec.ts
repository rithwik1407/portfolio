import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const slugs = ["squadsync", "kubernetes-ids", "morning-pulse-ai", "neurofs"];
const pages = ["/", "/about", "/projects", ...slugs.map((s) => `/projects/${s}`), "/experience", "/achievements", "/ai-studio", "/ai-studio?tab=architecture", "/ai-studio?tab=interview", "/contact", "/resume"];

function watch(page: Page) {
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (m) => m.type() === "error" && problems.push(m.text()));
  return problems;
}

for (const theme of ["dark", "light"])
  for (const path of pages)
    test(`${path} in ${theme}: accessible, no errors, no sideways scroll`, async ({ page }) => {
      const problems = watch(page);
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.addInitScript((t) => localStorage.setItem("theme", t), theme);
      await page.goto(path);
      await expect(page.locator("h1")).toHaveCount(1);
      await page.waitForLoadState("networkidle");
      const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
      expect(violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target).join(" ")}`)).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
      expect(problems).toEqual([]);
    });

test("every internal link works and every page has its own title", async ({ page, request }) => {
  test.slow();
  const seen = new Set<string>();
  const titles = new Set<string>();
  const queue = ["/"];
  while (queue.length) {
    const path = queue.pop()!;
    if (seen.has(path)) continue;
    seen.add(path);
    const response = await request.get(path);
    expect(response.status(), path).toBe(200);
    const html = await response.text();
    titles.add(/<title>(.*?)<\/title>/.exec(html)![1]!);
    for (const [, href] of html.matchAll(/<a[^>]+href="(\/[^"#]*)/g)) if (!/\.(pdf|svg|webp)$/.test(href!)) queue.push(href!.replaceAll("&amp;", "&"));
  }
  expect(seen.size).toBeGreaterThanOrEqual(12);
  // Architecture Lab is a tab of AI Studio, so it shares that title.
  expect(titles.size).toBe(new Set([...seen].map((p) => p.split("?")[0])).size);
  expect((await page.goto("/nothing-here"))!.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
});

test("search and social metadata", async ({ page, request }) => {
  await page.goto("/projects/squadsync");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "http://localhost:3000/projects/squadsync");
  const image = await page.locator('meta[property="og:image"]').getAttribute("content");
  expect((await request.get(image!)).headers()["content-type"]).toBe("image/png");
  expect(await (await request.get("/sitemap.xml")).text()).toContain("/projects/neurofs");
  expect(await (await request.get("/robots.txt")).text()).toContain("Sitemap:");
});

test("nothing on the site breaks the content security policy", async ({ page }) => {
  await page.addInitScript(() => {
    const store = window as unknown as { violations: string[] };
    store.violations = [];
    addEventListener("securitypolicyviolation", (e) => store.violations.push(`${e.violatedDirective} ${e.blockedURI}`));
  });
  for (const path of ["/", "/ai-studio", "/ai-studio?tab=architecture"]) {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    expect(await page.evaluate(() => (window as unknown as { violations: string[] }).violations), path).toEqual([]);
  }
});

test("content is readable without JavaScript", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Akula Rithwik" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Krithothon 4.0" })).toBeVisible();
  await context.close();
});

test("project links point to the live app and the source code", async ({ page }) => {
  await page.goto("/projects/squadsync");
  await expect(page.getByRole("link", { name: "Open live app" })).toHaveAttribute("href", "https://squad-alert.vercel.app");
  await expect(page.getByRole("link", { name: "View source code" })).toHaveAttribute("href", "https://github.com/rithwik1407/squad_alert");
  await page.goto("/projects");
  await expect(page.locator("article")).toHaveCount(4);
});

test("résumé downloads and the education matches it", async ({ page, request }) => {
  await page.goto("/");
  const link = page.locator("header a[download]").first();
  const href = await link.getAttribute("href");
  const file = await request.get(href!);
  expect(file.headers()["content-type"]).toBe("application/pdf");
  await page.goto("/experience");
  await expect(page.getByRole("heading", { name: "Associate Software Engineer, Bristol Myers Squibb (BMS)" })).toBeVisible();
  await page.goto("/about");
  await expect(page.getByText("VNR VJIET, Hyderabad, 2023 to present, GPA 9.00")).toBeVisible();
});

test("theme choice survives a reload", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Switch to light theme" }).click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.getByRole("button", { name: "Switch to dark theme" })).toBeVisible();
});

test("mobile menu opens, traps nothing behind it and closes", async ({ page, isMobile }) => {
  test.skip(!isMobile);
  await page.goto("/");
  await page.getByRole("button", { name: "Open menu" }).click();
  await expect(page.locator("main")).toHaveJSProperty("inert", true);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Open menu" })).toBeFocused();
  await page.getByRole("button", { name: "Open menu" }).click();
  await page.locator("#mobile-menu").getByRole("link", { name: "Projects" }).click();
  await expect(page).toHaveURL(/\/projects$/);
  await expect(page.locator("#mobile-menu")).toHaveCount(0);
  await expect(page.locator("main")).toHaveJSProperty("inert", false);
});

test("skills change with the keyboard", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("tab", { name: "Programming" }).focus();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("tab", { name: "Frontend" })).toBeFocused();
  await expect(page.getByRole("tabpanel").getByText("Next.js")).toBeVisible();
});

test("contact form explains problems, then prepares the email", async ({ page }) => {
  await page.goto("/contact");
  await page.getByRole("button", { name: "Open in your email app" }).click();
  await expect(page.getByLabel("Your name")).toBeFocused();
  await expect(page.getByText("Enter your name.")).toBeVisible();
  await page.getByLabel("Your name").fill("Asha Rao");
  await page.getByLabel("Your email").fill("asha@company.com");
  await page.getByRole("textbox", { name: "Message" }).fill("We have an opening on our platform team.");
  await page.getByRole("button", { name: "Open in your email app" }).click();
  await expect(page.getByText("Your email app should have opened")).toBeVisible();
});

// --- 3D scene -------------------------------------------------------------------------------------

test("3D scene is lazy, replaces the still image and stops off screen", async ({ page }) => {
  test.slow();
  const problems = watch(page);
  await page.addInitScript(() => {
    const counter = window as unknown as { draws: number };
    counter.draws = 0;
    for (const name of ["drawElements", "drawElementsInstanced", "drawArrays"] as const) {
      const original = WebGL2RenderingContext.prototype[name] as (...args: unknown[]) => void;
      Object.assign(WebGL2RenderingContext.prototype, { [name](...args: unknown[]) { counter.draws += 1; return original.apply(this, args); } });
    }
  });
  await page.goto("/?scene=on");
  await expect(page.locator('[data-scene="live"] canvas')).toBeVisible({ timeout: 45_000 });
  await page.locator("footer").scrollIntoViewIfNeeded();
  await page.waitForTimeout(700);
  const draws = () => page.evaluate(() => (window as unknown as { draws: number }).draws);
  const before = await draws();
  expect(before).toBeGreaterThan(0);
  await page.waitForTimeout(800);
  expect(await draws(), "draw calls while off screen").toBe(before);
  expect(problems).toEqual([]);
});

test("3D code is never downloaded with reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  let bytes = 0;
  page.on("response", async (r) => { if (r.url().endsWith(".js")) bytes = Math.max(bytes, (await r.body().catch(() => Buffer.alloc(0))).length); });
  await page.goto("/?scene=on");
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(2500);
  await expect(page.locator("[data-scene] canvas")).toHaveCount(0);
  await expect(page.locator('[data-scene="static"] img')).toBeVisible();
  expect(bytes, "largest script").toBeLessThan(450_000);
});

// --- architecture explorer --------------------------------------------------------------------------

test("architecture explorer: select, step, zoom, reset, keyboard", async ({ page }) => {
  await page.goto("/ai-studio?tab=architecture&project=kubernetes-ids");
  const node = page.locator('.react-flow__node[data-id="ctrl"]');
  await expect(node).toBeVisible();
  await node.click();
  await expect(page.getByRole("heading", { name: "Deception controller" })).toBeVisible();
  await page.getByRole("button", { name: "Start" }).click();
  await expect(page.getByRole("heading", { name: "Traffic" })).toBeVisible();
  await page.getByRole("button", { name: "Next step" }).click();
  await expect(page.getByRole("heading", { name: "Capture" })).toBeVisible();

  const view = page.locator(".react-flow__viewport");
  const before = await view.getAttribute("style");
  await page.getByRole("button", { name: /zoom in/i }).click();
  await expect(view).not.toHaveAttribute("style", before!);
  await page.getByRole("button", { name: "Reset view" }).click();
  await expect.poll(async () => {
    const scale = (s: string | null) => Number(/scale\(([\d.]+)/.exec(s ?? "")?.[1]);
    return Math.abs(scale(await view.getAttribute("style")) - scale(before));
  }).toBeLessThan(0.01);

  await page.locator('.react-flow__node[data-id="db"]').focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Knowledge base" })).toBeVisible();
});

// --- assistant --------------------------------------------------------------------------------------

test("assistant answers with sources, remembers the project and shows its steps", async ({ page }) => {
  await page.goto("/ai-studio");
  const input = page.getByLabel("Your question");
  await input.fill("Tell me about NeuroFS");
  await input.press("Enter");
  await expect(page.getByText("How this answer was made")).toBeVisible();
  await expect(page.getByRole("link", { name: "NeuroFS: overview", exact: true })).toHaveAttribute("href", "/projects/neurofs");
  await input.fill("What was hard about it?");
  await input.press("Enter");
  await expect(page.getByText("Engineering challenges in NeuroFS", { exact: false }).first()).toBeVisible();
  await page.reload();
  await expect(page.getByText("Tell me about NeuroFS")).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => v.id)).toEqual([]);
});

test("floating assistant opens on any page and closes with Escape", async ({ page }) => {
  await page.goto("/about");
  await page.getByRole("button", { name: /ask/i }).click();
  const dialog = page.getByRole("dialog", { name: "Bitfolio Intelligence" });
  await dialog.getByRole("button", { name: "Summarise his technical achievements" }).click();
  await expect(dialog.getByText("Krithothon 4.0", { exact: false }).first()).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test("a chat question continues in the interview simulator", async ({ page }) => {
  await page.goto("/ai-studio");
  await page.getByLabel("Your question").fill("Ask him a Java interview question");
  await page.keyboard.press("Enter");
  await page.getByRole("link", { name: "Answer it in the simulator" }).click();
  await page.getByRole("button", { name: "Continue with the Java question" }).click();
  for (let n = 1; n <= 3; n++) {
    await expect(page.getByText(`question ${n} of 3`, { exact: false })).toBeVisible();
    await page.getByLabel("Your answer").fill("It compares references in memory, while equals compares the value.");
    await page.getByRole("button", { name: "Check my answer" }).click();
    await expect(page.getByRole("heading", { name: "Model answer" })).toBeVisible();
    if (n < 3) await page.getByRole("button", { name: "Next question" }).click();
  }
  await expect(page.getByText(/You covered \d+ of \d+ key points/)).toBeVisible();
});

test("an answer survives leaving the page and coming back", async ({ page }) => {
  const ids: string[] = [];
  await page.route("**/api/ai/chat", async (route) => {
    ids.push((route.request().postDataJSON() as { requestId: string }).requestId);
    await new Promise((resolve) => setTimeout(resolve, 1500)); // a slow server
    await route.continue().catch(() => {});
  });
  await page.goto("/ai-studio");
  await page.getByLabel("Your question").fill("Explain SquadSync");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Stop" })).toBeVisible();
  // Move to another page inside the site, then back.
  await page.locator("footer").getByRole("link", { name: "About" }).click();
  await expect(page).toHaveURL(/about/);
  await page.goBack();
  await expect(page.getByText("How this answer was made")).toBeVisible();
  await expect(page.getByText("Stopped.")).toHaveCount(0);
  // Reload in the middle of a question: the same request is picked up again.
  await page.getByLabel("Your question").fill("What was hard about it?");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(300);
  await page.reload();
  await expect(page.getByText("Engineering challenges in SquadSync", { exact: false }).first()).toBeVisible();
  await expect(page.getByText("What was hard about it?")).toHaveCount(1);
  expect(ids.at(-1)).toBe(ids.at(-2));
});

test("a dropped connection is retried by itself", async ({ page }) => {
  let calls = 0;
  await page.route("**/api/ai/chat", (route) => (++calls === 1 ? route.abort() : route.continue()));
  await page.goto("/ai-studio");
  await page.getByLabel("Your question").fill("Explain NeuroFS");
  await page.keyboard.press("Enter");
  await expect(page.getByText("How this answer was made")).toBeVisible();
  expect(calls).toBe(2);
});

test("opening any page wakes the assistant", async ({ page }) => {
  const wake = page.waitForRequest("**/health");
  await page.goto("/about");
  await wake;
});

test("a broken connection is explained", async ({ page }) => {
  await page.route("**/api/ai/chat", (r) => r.abort());
  await page.goto("/ai-studio");
  await page.getByLabel("Your question").fill("Explain SquadSync");
  await page.keyboard.press("Enter");
  await expect(page.getByText("The assistant can't be reached right now.", { exact: false }).first()).toBeVisible({ timeout: 15_000 });
});

test("command bar: keyboard, search, navigation and accessibility", async ({ page }) => {
  const problems = watch(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Search and commands" }).click();
  const box = page.getByRole("combobox", { name: "Search pages, projects and commands" });
  await expect(box).toBeFocused();
  const { violations } = await new AxeBuilder({ page }).include(".command-bar").disableRules(["color-contrast"]).analyze();
  expect(violations.map((v) => v.id)).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(box).toBeHidden();
  await page.keyboard.press("Control+k");
  await box.fill("neuro");
  await expect(page.getByRole("option").first()).toContainText("NeuroFS");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/projects\/neurofs$/);
  await expect(page.locator("[data-warp]")).toBeHidden();
  expect(problems).toEqual([]);
});

test("command bar changes the theme and hands questions to the assistant", async ({ page }) => {
  await page.goto("/?scene=off");
  await page.keyboard.press("Control+k");
  const box = page.getByRole("combobox", { name: "Search pages, projects and commands" });
  await box.fill("light theme");
  await page.keyboard.press("Enter");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await box.fill("Which databases has he used?");
  await page.getByRole("option", { name: /Ask the AI twin/ }).click();
  await expect(page).toHaveURL(/\/ai-studio$/);
  await expect(page.getByRole("region", { name: "Conversation" })).toContainText("Which databases has he used?");
  await expect(page.getByText("How this answer was made")).toBeVisible();
});

test("skills globe: a choice opens the matching skill, and a drag doesn't", async ({ page }) => {
  await page.goto("/");
  const globe = page.locator("[data-globe]");
  await globe.scrollIntoViewIfNeeded();
  await globe.locator('[data-skill="MongoDB"]').dispatchEvent("click");
  await expect(page.getByRole("tab", { name: "Databases" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("tabpanel").locator("[data-on]")).toContainText("MongoDB");
  const area = (await globe.boundingBox())!;
  await page.mouse.move(area.x + area.width / 2, area.y + area.height / 2);
  await page.mouse.down();
  await page.mouse.move(area.x + area.width / 2 + 90, area.y + area.height / 2, { steps: 6 });
  await page.mouse.up();
  await expect(page.getByRole("tab", { name: "Databases" })).toHaveAttribute("aria-selected", "true");
});

test("crystal cursor: on with a mouse, rests when idle, and can be switched off", async ({ page, isMobile }) => {
  test.skip(isMobile, "phones have no cursor");
  await page.goto("/?scene=off");
  const root = page.locator("html");
  await expect(root).toHaveAttribute("data-cursor", "crystal");
  await page.mouse.move(200, 300);
  await page.mouse.move(420, 340, { steps: 5 });
  expect(await page.evaluate(() => getComputedStyle(document.elementFromPoint(420, 340)!).cursor)).toContain("data:image/png");
  await page.keyboard.press("Control+k");
  await page.getByRole("combobox", { name: "Search pages, projects and commands" }).fill("normal cursor");
  await page.keyboard.press("Enter");
  await expect(root).not.toHaveAttribute("data-cursor", "crystal");
  await page.reload();
  await page.waitForTimeout(800);
  await expect(root).not.toHaveAttribute("data-cursor", "crystal");
});

test("reduced motion keeps the normal cursor and skips the warp", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.waitForTimeout(800);
  await expect(page.locator("html")).not.toHaveAttribute("data-cursor", "crystal");
  await page.getByRole("link", { name: "Explore projects" }).click();
  await expect(page).toHaveURL(/\/projects$/);
  await expect(page.locator("[data-warp]")).toBeHidden();
});
