# The Workbench site — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the zero-JavaScript landing page with the Workbench mockup (F), promoted to the repository root, tested, and released to `main`.

**Architecture:** Plain ES modules served as-is by legacy GitHub Pages from `main` `/`. three.js r187 and the 19 add-on files the scene uses are vendored under `vendor/three/` and loaded through an import map. A Playwright suite with axe drives the real page in Chromium with software WebGL.

**Tech Stack:** HTML, CSS, JavaScript (ES modules, no build), three.js r187, mise (Node 24, just, lychee), npm dev deps (`@playwright/test` 1.66.0, `@axe-core/playwright` 4.14.1, `eslint` 10.17.0, `@eslint/js` 10.0.1, `prettier` 3.10.3), W3C vnu via Docker.

**Spec:** `docs/superpowers/specs/2026-12-14-workbench-site-design.md`

## Global Constraints

- No build step: what is committed is what is served.
- No external requests at runtime; everything the page loads is in the repo.
- The only studio claim allowed in copy: "Small games, written by AI."
- Nine games, exactly as in the spec's catalogue table; Duskfall is `soon`.
- `mockups/` is never committed (it is listed in `.git/info/exclude`).
- Source: `mockups/f-workbench/` (code), `mockups/shared/games.js`, `mockups/shared/shots/*.jpg`, `mockups/shared/vendor/` (three.js).
- Conventional Commits, imperative, no trailing period, no AI attribution.
- Pin GitHub Actions by commit SHA. Reuse: `actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1`, `jdx/mise-action@138657d3802327733c2c415677eb495ff96a46ca # v5.6.0`; vnu image `ghcr.io/validator/validator@sha256:3f0f5a507c1b93960145f9ceb9df2981eb3e9b092444aae29cb941cfabf5e824`.

## Review Focus

1. **Broken paths after the move** (a `../shared/...` left behind, a shot or add-on missing) — every test's `afterEach` fails on any failed request or HTTP ≥ 400 response, not only console errors. (Task 1)
2. **WebGL present but unusable** (context creation returns null, or scene setup throws) — the visitor gets the list fallback, never a blank desk. Test stubs `getContext` to return `null` for WebGL and expects the fallback. (Task 2)
3. **Keyboard-only visitor** — Tab reaches "Toy box", Enter opens it, Enter on a row boots that game, focus lands on the card title, Escape closes the card. (Task 2)
4. **Rotating or resizing a phone mid-session** — no errors and the Toy box still boots a game after `setViewportSize` from 390×844 to 844×390. (Task 2)
5. **Deep link to a game** (`/#chess`) — opens that game's card on load. (Task 1)

---

### Task 1: Promote the Workbench to the site root, with tooling and smoke tests

**Files:**

- Create: `mise.toml`, `package.json`, `package-lock.json`, `eslint.config.mjs`, `.prettierignore`, `playwright.config.mjs`, `tests/site.spec.mjs`
- Create (moved from mockups): `index.html`, `style.css`, `js/main.js`, `js/toys.js`, `js/desk.js`, `js/screen.js`, `js/sound.js`, `js/kit.js`, `js/games.js`, `assets/shots/{nutshell-ninja-title,pinball,chess,solitaire,scrapburn-title,duskfall}.jpg`, `vendor/three/three.module.js`, `vendor/three/three.core.js`, `vendor/three/LICENSE`, `vendor/three/addons/**` (the 19 files below)
- Modify: `justfile` (rewrite), `.gitignore`
- Delete: `tools/`, `assets/hd/`, `assets/press-start-2p-latin.woff2`, `assets/press-start-2p-OFL.txt`, `.pa11y.json`

**Interfaces:**

- Produces: `document.body.dataset.desk` = `"ready"` once the 3D desk has rendered its first frame and toys are placed, or `"fallback"` when the list fallback is shown. Tests wait on this.
- Produces: `window.LOOPBACK_GAMES` (classic script `js/games.js`), each `shot` path is `assets/shots/<file>.jpg`.
- Produces: import map `{"imports":{"three":"./vendor/three/three.module.js","three/addons/":"./vendor/three/addons/"}}`.
- Produces: `tests/site.spec.mjs` helpers `openToyBox(page)` and `bootFromToyBox(page, title)` (returns after `#crt-title` has the title) and the shared `beforeEach`/`afterEach` error capture, reused by Task 2.

Add-on files to vendor (from `mockups/shared/vendor/addons/`, same relative paths): `environments/RoomEnvironment.js`, `math/SimplexNoise.js`, `postprocessing/{EffectComposer,FXAAPass,GTAOPass,MaskPass,OutputPass,Pass,RenderPass,SMAAPass,ShaderPass,UnrealBloomPass}.js`, `shaders/{CopyShader,FXAAShader,GTAOShader,LuminosityHighPassShader,OutputShader,PoissonDenoiseShader,SMAAShader}.js`.

- [ ] **Step 1: Tooling.** `mise.toml` `[tools]`: `node = "24"`, `just = "1.59.0"`, `lychee = "0.24.2"`, `actionlint = "1.7.12"`. `package.json`: `"private": true`, `"type": "module"`, `"engines": {"node": ">=24"}`, devDependencies pinned exactly to the versions in Tech Stack. `.gitignore`: `node_modules/`, `test-results/`, `playwright-report/`. `.prettierignore`: `vendor/`, `package-lock.json`, `test-results/`, `playwright-report/`, `docs/superpowers/specs/2026-08-24-landing-page-design.md`. `eslint.config.mjs`: `@eslint/js` recommended plus Duskfall's rules (`eqeqeq`, `no-console`, `no-eval`, `no-implied-eval`, `no-new-func`, `no-var`, `prefer-const`, `no-unused-vars`), browser globals for `js/**`, node globals for `*.mjs` and `tests/**`, ignore `vendor/`. `playwright.config.mjs`: `testDir: "tests"`, `testMatch: "**/*.spec.mjs"`, one Chromium project with `launchOptions.args: ["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]`, `timeout: 90_000`, `expect.timeout: 30_000`, `use.baseURL` = `process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:8766"`, and `webServer` (`python3 -m http.server 8766 --bind 127.0.0.1`) only when `PLAYWRIGHT_BASE_URL` is unset, `reporter: "list"`. Run `mise install && npm install`.

- [ ] **Step 2: Write the failing tests** in `tests/site.spec.mjs`. `beforeEach` records `pageerror`, console `error`, `requestfailed`, and responses with status ≥ 400; `afterEach` expects that list `toEqual([])`. Pages load with `?quality=low` unless the test says otherwise.
  - `home loads the desk with the brand and all nine games`: `h1` has text `Loopback Games`; `body[data-desk="ready"]`; toy box lists exactly these 9 titles in this order: Nutshell Ninja, Loopback Pinball, Loopback Chess, Solitaire, Scrapburn, Duskfall, Null Protocol, Roots of Iron, Treeline.
  - `booting a playable game shows Play now`: boot "Loopback Pinball" → link "Play now" has `href` `https://loopback-games.github.io/pinball/`.
  - `booting Scrapburn shows View on GitHub`: link has `href` `https://github.com/Loopback-Games/scrapburn`.
  - `booting Duskfall shows Coming soon and no link`: `#crt-action` contains text `Coming soon`, and has 0 `a` elements; `#crt-img` `src` ends with `assets/shots/duskfall.jpg`.
  - `a deep link opens that game`: `goto("/?quality=low#chess")` → `#crt-title` has text `Loopback Chess`.
  - `the high tier renders without errors`: `goto("/?quality=high")` → `body[data-desk="ready"]`.

- [ ] **Step 3: Run to verify they fail.** `npx playwright test` → FAIL (the old page has no toy box).

- [ ] **Step 4: Move the files.** Copy the sources listed above into place. In `index.html`: replace the import map with the one in Interfaces; `../shared/games.js` → `js/games.js`; `main.js` → `js/main.js`; the logo → `assets/logo.png`; icon links → `assets/favicon.png` and `assets/apple-touch-icon.png`; carry over from the old page the `canonical`, all `og:*` and `twitter:card` tags; title `Loopback Games — small games, written by AI`; description `Loopback Games makes small games, written by AI. Pick a toy up off the desk and boot its game.`; `og:description` `Small games, written by AI.`. In `js/games.js` change every `shot` to `assets/shots/<file>.jpg`. Remove `window.__workbench`. Set `document.body.dataset.desk` per Interfaces. Delete the old-site files listed under Delete.

- [ ] **Step 5: Rewrite `justfile`** with `set shell := ["bash", "-euo", "pipefail", "-c"]`, `export PATH := justfile_directory() / "node_modules/.bin:" + env_var("PATH")`, and recipes: `setup` (`mise install`, `npm ci --ignore-scripts --no-audit --no-fund`, `playwright install chromium`), `fmt` (`prettier --write .`), `lint` (`prettier --check .`, `eslint .`, `actionlint`), `html` (vnu via the pinned Docker image, `--errors-only --skip-non-html /src/index.html /src/404.html`), `links` (`lychee --no-progress --accept 200,204,206 --root-dir "$PWD" index.html 404.html README.md js/games.js`), `test` (`playwright test`), `serve` (port 8765, `--bind 127.0.0.1`), `clean` (`rm -rf node_modules test-results playwright-report`), `ci` (`setup lint html links test`). Run `just fmt`.

- [ ] **Step 6: Verify.** `just lint && just test` → all pass. Fix any ESLint findings in `js/` (do not disable rules).

- [ ] **Step 7: Commit.** `feat: replace the landing page with the Workbench`

### Task 2: Fallbacks, motion, phone and accessibility

**Files:**

- Modify: `js/main.js` (fallback on any scene-setup failure), `tests/site.spec.mjs`
- Possibly modify: `style.css`, `index.html` for axe findings

**Interfaces:**

- Consumes: Task 1 helpers, `body[data-desk]`.

- [ ] **Step 1: Write the failing tests.**
  - `?nogl shows the list fallback with all nine games and working cards`: `body[data-desk="fallback"]`; `#fallback-list` has 9 buttons; clicking "Loopback Chess" shows link "Play now" with `href` `https://loopback-games.github.io/chess/`.
  - `a browser whose WebGL context fails gets the fallback`: `addInitScript` wraps `HTMLCanvasElement.prototype.getContext` to return `null` for `webgl`, `webgl2` and `experimental-webgl`; expect `body[data-desk="fallback"]`. (Console errors from three.js about the context are the only allowed entries; filter messages containing `WebGL` for this test.)
  - `keyboard alone can open the toy box, boot a game and close it`: Tab until "Toy box" is focused, Enter, Tab to "Solitaire" row, Enter → `#crt-title` is focused with text `Solitaire`; Escape → `#crt` has attribute `inert`.
  - `reduced motion still boots a game`: `page.emulateMedia({ reducedMotion: "reduce" })` then boot "Treeline" → `#crt-title` text `Treeline`, `#crt-shot` is hidden (Treeline has no shot).
  - `a phone can boot a game and survive rotation`: viewport 390×844, boot "Nutshell Ninja" → link "Play now" visible within the viewport; `setViewportSize({width:844,height:390})`; boot "Loopback Pinball" from the toy box → title `Loopback Pinball`.
  - `no axe violations on the desk, the open toy box, an open card, and the fallback`: `new AxeBuilder({ page }).withTags(["wcag2a","wcag2aa","wcag21a","wcag21aa","wcag22aa"]).analyze()` → `violations` equals `[]` in each of the four states.

- [ ] **Step 2: Run to verify.** `npx playwright test` → the context-failure test FAILS if scene setup is not guarded; record which others fail.

- [ ] **Step 3: Implement.** In `js/main.js`, treat any exception from `createDesk(renderer)` (and a `webglcontextlost` before first frame) like no renderer: dispose the renderer if any, show the fallback, set `data-desk="fallback"`. Fix axe findings in markup or CSS (contrast, names, landmarks) without changing the look beyond what the fix needs.

- [ ] **Step 4: Verify.** `just lint && just test` → all pass.

- [ ] **Step 5: Commit.** `fix: fall back to the list whenever the desk cannot draw` (or split into `fix:` / `test:` commits as the changes fall).

### Task 3: The 404 page

**Files:**

- Modify: `404.html` (rewrite), Create: `404.css`
- Test: `tests/site.spec.mjs`

- [ ] **Step 1: Write the failing test.** `the 404 page links home and passes axe`: `goto("/404.html")` → `h1` has text `404`; link named `Back to the desk` has `href` `/`; axe `violations` equals `[]`; no stylesheet request to `/style.css` fails.

- [ ] **Step 2: Run to verify it fails.** Expected FAIL: no link named `Back to the desk`.

- [ ] **Step 3: Implement.** Static page, no JavaScript, absolute paths (it is served at any depth). Night-desk look from the Workbench palette in `404.css`: the logo, `404`, copy `The loop came back empty. Whatever was at this address is not here.`, and the `Back to the desk` link. Keep `robots noindex`. No font files.

- [ ] **Step 4: Verify.** `just lint && just test && just html` → pass.

- [ ] **Step 5: Commit.** `feat: restyle the 404 page to match the Workbench`

### Task 4: CI, README and docs

**Files:**

- Modify: `.github/workflows/ci.yml` (rewrite), `README.md` (rewrite)

- [ ] **Step 1: Workflow.** Triggers kept: push to `main`, `pull_request`, weekly `cron: "23 6 * * 1"`, `workflow_dispatch`. `permissions: contents: read`. One job named `ci`, `timeout-minutes: 20`: checkout (pinned, `persist-credentials: false`), mise-action (pinned), `just ci`. On failure, upload `test-results/` with `actions/upload-artifact` pinned by SHA (look up the current v7 release SHA with `gh api repos/actions/upload-artifact/git/ref/tags/<tag>`).

- [ ] **Step 2: README.** What the site is; the rules it now keeps (no build step, no runtime external requests, vendored three.js r187 MIT); layout (from the spec's Structure); `just setup`, `just serve`, `just ci`; adding a game = one entry in `js/games.js`, a screenshot in `assets/shots/`, and a toy builder added to `TOY_BUILDERS` in `js/toys.js` (a game without one is shown only in the Toy box, not on the desk) and a slot in the `LAYOUTS` tables in `js/main.js` (sized for nine toys today); quality tiers and `?quality=`; `?nogl`; credits (three.js MIT, everything else MIT). Keep the "Where the crest comes from" section.

- [ ] **Step 3: Verify.** `just ci` locally → every recipe passes (requires Docker for `html`).

- [ ] **Step 4: Commit.** `ci: run lint, html, links and the browser suite through just ci` and `docs: describe the Workbench site`.

### Task 5: Release

- [ ] **Step 1:** `git push -u origin feat/workbench-site` (retry network errors up to 4 times with backoff).
- [ ] **Step 2:** `gh pr create` titled `feat: replace the landing page with the Workbench`, body summarizing the spec, the catalogue change (Larry and Looplings out; Chess, Nutshell Ninja, Scrapburn, Duskfall, Null Protocol, Roots of Iron, Treeline in), and the test evidence.
- [ ] **Step 3:** Watch the `ci` check: `gh pr checks --watch`. Fix and push until green.
- [ ] **Step 4:** `gh pr merge --squash --delete-branch`.
- [ ] **Step 5: Verify live.** Wait for Pages (`gh api repos/Loopback-Games/loopback-games.github.io/pages/builds/latest --jq .status` is `built`), then `PLAYWRIGHT_BASE_URL=https://loopback-games.github.io npx playwright test -g "home loads|Play now"` → pass.
