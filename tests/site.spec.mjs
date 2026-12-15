import { expect, test } from "@playwright/test";

const TITLES = [
  "Nutshell Ninja",
  "Loopback Pinball",
  "Loopback Chess",
  "Solitaire",
  "Scrapburn",
  "Duskfall",
  "Null Protocol",
  "Roots of Iron",
  "Treeline",
];

// Every test fails on a page error, a console error, a failed request or an
// HTTP error response. A path left pointing at the old mockup folder shows up here.
const watch = new WeakMap();
test.beforeEach(async ({ page }) => {
  const state = { found: [], allowed: [] };
  watch.set(page, state);
  const note = (line) => {
    if (!state.allowed.some((re) => re.test(line))) state.found.push(line);
  };
  page.on("pageerror", (e) => note(`pageerror: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() === "error") note(`console: ${m.text()}`);
  });
  page.on("requestfailed", (r) =>
    note(`failed: ${r.url()} ${r.failure()?.errorText}`),
  );
  page.on("response", (r) => {
    if (r.status() >= 400) note(`http ${r.status()}: ${r.url()}`);
  });
});
test.afterEach(({ page }) => {
  expect(watch.get(page).found).toEqual([]);
});

async function openDesk(page, query = "?quality=low") {
  await page.goto(`/${query}`);
  await expect(page.locator("body")).toHaveAttribute(
    "data-desk",
    /^(ready|fallback)$/,
    { timeout: 60_000 },
  );
}

async function openToyBox(page) {
  await page.getByRole("button", { name: /toy box/i }).click();
  const box = page.getByRole("dialog", { name: "Toy box" });
  await expect(box).toBeVisible();
  return box;
}

async function bootFromToyBox(page, title) {
  const box = await openToyBox(page);
  await box.getByRole("button", { name: new RegExp(`^${title}\\b`) }).click();
  await expect(page.locator("#crt-title")).toHaveText(title);
}

test("home loads the desk with the brand and all nine games", async ({
  page,
}) => {
  await openDesk(page);
  await expect(page.locator("h1")).toHaveText("Loopback Games");
  await expect(page.locator("body")).toHaveAttribute("data-desk", "ready");
  const box = await openToyBox(page);
  await expect(box.locator(".toy-title")).toHaveText(TITLES);
});

test("booting a playable game shows Play now", async ({ page }) => {
  await openDesk(page);
  await bootFromToyBox(page, "Loopback Pinball");
  await expect(page.getByRole("link", { name: "Play now" })).toHaveAttribute(
    "href",
    "https://loopback-games.github.io/pinball/",
  );
});

test("booting Scrapburn shows View on GitHub", async ({ page }) => {
  await openDesk(page);
  await bootFromToyBox(page, "Scrapburn");
  await expect(
    page.getByRole("link", { name: "View on GitHub" }),
  ).toHaveAttribute("href", "https://github.com/Loopback-Games/scrapburn");
});

test("booting Duskfall shows Coming soon and no link", async ({ page }) => {
  await openDesk(page);
  await bootFromToyBox(page, "Duskfall");
  const action = page.locator("#crt-action");
  await expect(action).toContainText("Coming soon");
  await expect(action.locator("a")).toHaveCount(0);
  await expect(page.locator("#crt-img")).toHaveAttribute(
    "src",
    /assets\/shots\/duskfall\.jpg$/,
  );
});

test("a deep link opens that game", async ({ page }) => {
  await page.goto("/?quality=low#chess");
  await expect(page.locator("#crt-title")).toHaveText("Loopback Chess", {
    timeout: 60_000,
  });
});

test("the high tier renders without errors", async ({ page }) => {
  await openDesk(page, "?quality=high");
  await expect(page.locator("body")).toHaveAttribute("data-desk", "ready");
});
