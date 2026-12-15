# loopback-games.github.io

The Loopback Games landing page: **the Workbench**, a game-maker's desk at
night, drawn in three.js. Every game is a toy on the desk. Pick one up and drop
it on the CRT to boot its card, with a screenshot, a blurb and a link to play.
Served straight from `main` by GitHub Pages at
<https://loopback-games.github.io/>.

## Rules this repo keeps

- **No build step.** What is committed is what is served. The JavaScript is
  plain ES modules loaded through an import map.
- **No external requests at runtime.** three.js r187 (MIT) is vendored under
  `vendor/three/` with only the add-ons the desk uses; the images are local and
  the fonts are the system's.
- **Every game is reachable without WebGL.** The Toy box button lists them all,
  and a browser that cannot draw the desk gets the same list instead.

## Layout

```
index.html            the Workbench
404.html, 404.css     not-found page in the same look, links home
style.css             page styles
js/                   the Workbench modules and games.js (the catalogue)
vendor/three/         three.js r187 core + only the add-ons used (MIT)
assets/               logo, favicons, social card, shots/ (game screenshots)
tests/                Playwright suite with axe
```

## Working on it locally

The toolchain is pinned in `mise.toml` and the commands live in the `justfile`.

```sh
just setup     # mise install, npm ci, Playwright's Chromium
just serve     # http://127.0.0.1:8765
just ci        # everything CI runs: lint, html, links, test
```

`just html` runs the W3C Nu Html Checker in Docker. Without `just`,
`python3 -m http.server 8765` serves the site just as well.

## Adding a game

1. Add one entry to `js/games.js`. `status` is `play` (runs in the browser,
   `url` launches it), `source` (`url` points at the repository) or `soon` (no
   link yet).
2. Put a screenshot in `assets/shots/` and point the entry's `shot` at it, or
   leave `shot: null`.
3. To put it on the desk, add a toy builder to `TOY_BUILDERS` in `js/toys.js`
   and give its id a slot in both `LAYOUTS` tables (`wide` and `tall`) in
   `js/main.js`. Those tables are sized for nine toys today. A game without a
   builder still shows in the Toy box, just not on the desk.
4. Add its title, in order, to `TITLES` in `tests/site.spec.mjs`.

## Quality and fallbacks

The desk picks a quality tier from the GPU it finds: `high` for discrete
graphics, `low` for software rendering and phones, `medium` otherwise. On
`medium` and `high` it steps down a tier if frames stay slow. Force one with
`?quality=high`, `?quality=medium` or `?quality=low`.

`?nogl` skips WebGL and shows the plain list, which is what a browser without
WebGL, or one whose desk fails to draw its first frame, gets anyway.

Reduced motion keeps the desk but sets the toys straight down instead of
dropping them in, stills the camera sway and the idle spins, and boots a game
almost instantly.

A game can be opened directly by its id: `/#chess`.

## Where the crest comes from

`assets/logo.png` is derived from `loopback_games.png`, the original square
mark. The circuit-board background is keyed out by luminance and the result is
quantised to 128 colours, which takes it from 910 kB to 18 kB:

```sh
magick loopback_games.png \
  \( +clone -colorspace Gray -level 14%,44% -sigmoidal-contrast 4x50% \) \
  -alpha off -compose CopyOpacity -composite -trim +repage \
  -resize 384x384 -dither None -colors 128 -strip assets/logo.png
```

`assets/og.jpg` is `loopback_games_full.jpeg` cropped to 1200x630.

## Credits

three.js by its authors, used under the MIT License; its license travels with
it in `vendor/three/LICENSE`.

Everything else is MIT licensed. See [LICENSE](LICENSE).
