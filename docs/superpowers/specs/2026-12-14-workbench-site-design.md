# Loopback Games landing page: the Workbench — design

Date: 2026-12-14
Supersedes: `2026-08-24-landing-page-design.md` (the zero-JavaScript pixel page)

## Intent

The landing page should feel like the games: fun, alive and impressive. Seven
throwaway mockups were built and compared; the owner chose **F, "The
Workbench"**, polished it, and asked for it to replace the live site.

The Workbench is a three.js scene of a game maker's desk at night under a desk
lamp. Each game is a toy on the desk with a paper name tag. Drag, toss or click a
toy to dock it on a turntable pad; a retro CRT boots that game and a card shows
its details and its action.

## Goals

- Replace the live page at `https://loopback-games.github.io/` with the Workbench.
- Show the current catalogue (nine games, below), from one data file.
- Work on desktop and phone, with keyboard, with reduced motion, and without WebGL.
- Keep CI meaningful for a JavaScript page: lint, HTML validity, links, and a
  browser suite with an accessibility audit.

## Non-goals

- A build step, bundler or TypeScript conversion.
- Shipping the other mockups (A–G stay local and untracked).
- Changing how Pages deploys (legacy: `main`, repository root).

## Anti-goals

- A page that errors, or shows nothing, on a machine without WebGL or with weak graphics.
- A game a visitor cannot reach by keyboard or screen reader.
- Claims about the studio beyond its tagline, "Small games, written by AI."

## Constraints

- **No build step.** What is committed is what is served.
- **No external requests at runtime.** three.js and its add-ons are vendored.
- **Plain ES modules** loaded through an import map.
- Previous rule lifted by the owner: JavaScript is now allowed.

## Approaches considered

1. **Promote the mockup as plain JavaScript and harden it** — chosen. Same code the
   owner approved, no build step, fits legacy Pages.
2. **Convert to TypeScript with a bundler** — rejected: needs a build step and an
   Actions deploy pipeline; a larger change than this needs.
3. **Ship the mockup folder untouched under `/mockups/f-workbench/`** — rejected:
   leaves test hooks, relative `../shared` paths and old CI in place.

## Catalogue

| Id               | Title            | Status | Link                                              |
| ---------------- | ---------------- | ------ | ------------------------------------------------- |
| `nutshell-ninja` | Nutshell Ninja   | play   | https://loopback-games.github.io/nutshell-ninja/  |
| `pinball`        | Loopback Pinball | play   | https://loopback-games.github.io/pinball/         |
| `chess`          | Loopback Chess   | play   | https://loopback-games.github.io/chess/           |
| `solitaire`      | Solitaire        | play   | https://loopback-games.github.io/solitaire/       |
| `scrapburn`      | Scrapburn        | source | https://github.com/Loopback-Games/scrapburn       |
| `duskfall`       | Duskfall         | soon   | —                                                 |
| `null-protocol`  | Null Protocol    | soon   | —                                                 |
| `roots-of-iron`  | Roots of Iron    | soon   | —                                                 |
| `treeline`       | Treeline         | soon   | —                                                 |

Removed: Lost Wages (`/larry/`) and Looplings (`/looplings/`), which 404 and have
no repository.

## Structure

```
index.html            the Workbench
404.html              not-found page in the same look, links home
style.css             page styles
js/                   the Workbench modules and games.js (the catalogue)
vendor/three/         three.js r187 core + only the add-ons used (MIT)
assets/               logo, favicons, social card, shots/ (game screenshots)
tests/                Playwright suite with axe
```

Removed with the old page: the sprite cast, `tools/`, `assets/hd/`, the
Press Start 2P font (unused by the Workbench), and their CI checks.

## Behavior kept from the mockup

Drag, toss and boot; the detail card with "Play now", "View on GitHub" or "Coming
soon"; Eject; the Toy box list (also the no-WebGL fallback); three lamp moods; the
cat and the duck; quality tiers chosen automatically, forced with
`?quality=high|medium|low`; reduced motion; phone bottom-sheet layout.

## Tooling and CI

- `mise.toml` pins Node; npm owns dev dependencies (ESLint, Prettier,
  `@playwright/test`, `@axe-core/playwright`).
- `just` recipes: `setup`, `fmt`, `lint`, `test`, `serve`, `clean`, `ci`.
- CI calls `just ci`: lint, HTML validity (vnu), links (lychee), Playwright suite.
- pa11y is replaced by axe inside the Playwright suite.

## Left to the builder

File split inside `js/`, test names, exact lint rules, and any small fixes the
tests turn up.
