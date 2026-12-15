import { expect, test } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";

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

/** Let one test expect a known message, e.g. three.js reporting a missing context. */
function allowProblem(page, pattern) {
  watch.get(page).allowed.push(pattern);
}

async function expectNoAxeViolations(page, state) {
  // axe measures contrast from computed color, so let open/boot fades finish first
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => Number.isFinite(a.effect?.getComputedTiming().endTime))
        .map((a) => a.finished.catch(() => {})),
    ),
  );
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(
    violations.map(
      (v) => `${state}: ${v.id} ${v.nodes.map((n) => n.target).join(" ")}`,
    ),
  ).toEqual([]);
}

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

test("?nogl shows the list fallback with all nine games and working cards", async ({
  page,
}) => {
  await openDesk(page, "?nogl");
  await expect(page.locator("body")).toHaveAttribute("data-desk", "fallback");
  const list = page.locator("#fallback-list");
  await expect(list.getByRole("button")).toHaveCount(9);
  await list.getByRole("button", { name: /^Loopback Chess\b/ }).click();
  await expect(page.getByRole("link", { name: "Play now" })).toHaveAttribute(
    "href",
    "https://loopback-games.github.io/chess/",
  );
});

test("a browser whose WebGL context fails gets the fallback", async ({
  page,
}) => {
  allowProblem(page, /WebGL/i);
  await page.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
      if (/webgl/i.test(type)) return null;
      return real.call(this, type, ...rest);
    };
  });
  await openDesk(page);
  await expect(page.locator("body")).toHaveAttribute("data-desk", "fallback");
  await expect(page.locator("#fallback-list").getByRole("button")).toHaveCount(
    9,
  );
});

test("a desk that fails to draw falls back to the list", async ({ page }) => {
  allowProblem(page, /draw failed in test/);
  await page.addInitScript(() => {
    for (const C of [
      globalThis.WebGL2RenderingContext,
      globalThis.WebGLRenderingContext,
    ]) {
      if (!C) continue;
      for (const name of ["drawElements", "drawArrays"]) {
        C.prototype[name] = () => {
          throw new Error("draw failed in test");
        };
      }
    }
  });
  await openDesk(page);
  await expect(page.locator("body")).toHaveAttribute("data-desk", "fallback");
  await expect(page.locator("#fallback-list").getByRole("button")).toHaveCount(
    9,
  );
});

test("keyboard alone can open the toy box, boot a game and close it", async ({
  page,
}) => {
  await openDesk(page);
  const toyBox = page.getByRole("button", { name: /toy box/i });
  for (
    let i = 0;
    i < 20 && !(await toyBox.evaluate((b) => b === document.activeElement));
    i++
  ) {
    await page.keyboard.press("Tab");
  }
  await expect(toyBox).toBeFocused();
  await page.keyboard.press("Enter");
  const row = page
    .getByRole("dialog", { name: "Toy box" })
    .getByRole("button", { name: /^Solitaire\b/ });
  for (
    let i = 0;
    i < 20 && !(await row.evaluate((b) => b === document.activeElement));
    i++
  ) {
    await page.keyboard.press("Tab");
  }
  await expect(row).toBeFocused();
  await page.keyboard.press("Enter");
  const title = page.locator("#crt-title");
  await expect(title).toHaveText("Solitaire");
  await expect(title).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.locator("#crt")).toHaveAttribute("inert", "");
  await expect(toyBox).toBeFocused();
});

test("reduced motion still boots a game", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openDesk(page);
  await bootFromToyBox(page, "Treeline");
  await expect(page.locator("#crt-shot")).toBeHidden();
});

test("a phone can boot a game and survive rotation", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openDesk(page);
  await bootFromToyBox(page, "Nutshell Ninja");
  await expect(page.getByRole("link", { name: "Play now" })).toBeInViewport();
  await page.setViewportSize({ width: 844, height: 390 });
  await bootFromToyBox(page, "Loopback Pinball");
});

test("no axe violations on the desk", async ({ page }) => {
  await openDesk(page);
  await expectNoAxeViolations(page, "desk");
});

test("no axe violations in the open toy box", async ({ page }) => {
  await openDesk(page);
  await openToyBox(page);
  await expectNoAxeViolations(page, "toy box");
});

test("no axe violations on an open card", async ({ page }) => {
  await openDesk(page);
  await bootFromToyBox(page, "Loopback Chess");
  await expectNoAxeViolations(page, "card");
});

test("no axe violations on the fallback list", async ({ page }) => {
  await openDesk(page, "?nogl");
  await expectNoAxeViolations(page, "fallback");
});

test("the 404 page links home and passes axe", async ({ page }) => {
  await page.goto("/404.html");
  await expect(page.locator("h1")).toHaveText("404");
  await expect(
    page.getByRole("link", { name: "Back to the desk" }),
  ).toHaveAttribute("href", "/");
  await expectNoAxeViolations(page, "404");
});

test("closing a card in the list fallback returns focus to its row", async ({
  page,
}) => {
  await openDesk(page, "?nogl");
  const row = page
    .locator("#fallback-list")
    .getByRole("button", { name: /^Scrapburn\b/ });
  await row.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#crt-title")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(row).toBeFocused();
  await row.press("Enter");
  await page.getByRole("button", { name: /close/i }).click();
  await expect(row).toBeFocused();
});

test("a game without a toy still boots from the Toy box", async ({ page }) => {
  await page.addInitScript(() => {
    let list;
    Object.defineProperty(window, "LOOPBACK_GAMES", {
      configurable: true,
      get: () => list,
      set(v) {
        list = [
          ...v,
          {
            ...v[0],
            id: "test-only",
            title: "Toyless Test Game",
            shot: null,
          },
        ];
      },
    });
  });
  await openDesk(page);
  await expect(page.locator("body")).toHaveAttribute("data-desk", "ready");
  await bootFromToyBox(page, "Toyless Test Game");
});

test("a desk that stops drawing mid-session falls back and finishes the boot", async ({
  page,
}) => {
  allowProblem(page, /draw failed in test/);
  await page.addInitScript(() => {
    for (const C of [
      globalThis.WebGL2RenderingContext,
      globalThis.WebGLRenderingContext,
    ]) {
      if (!C) continue;
      for (const name of ["drawElements", "drawArrays"]) {
        const real = C.prototype[name];
        C.prototype[name] = function (...args) {
          if (globalThis.__failDraw) throw new Error("draw failed in test");
          return real.apply(this, args);
        };
      }
    }
  });
  await openDesk(page);
  await expect(page.locator("body")).toHaveAttribute("data-desk", "ready");
  const box = await openToyBox(page);
  await box.getByRole("button", { name: /^Solitaire\b/ }).click();
  await page.evaluate(() => {
    globalThis.__failDraw = true;
  });
  await expect(page.locator("body")).toHaveAttribute("data-desk", "fallback");
  await expect(page.locator("#crt-title")).toHaveText("Solitaire");
  await expect(page.locator("#fallback-list").getByRole("button")).toHaveCount(
    9,
  );
});

test("a software renderer draws the desk at half resolution", async ({
  page,
}) => {
  // the suite runs on SwiftShader, which is fill-bound: full resolution there is a slideshow
  await openDesk(page);
  await expect(page.locator("body")).toHaveAttribute("data-desk", "ready");
  const { width, inner } = await page.evaluate(() => ({
    width: document.getElementById("scene").width,
    inner: innerWidth,
  }));
  expect(width).toBe(Math.round(inner / 2));
});
