# Loopback Games landing page

set shell := ["bash", "-euo", "pipefail", "-c"]
export PATH := justfile_directory() / "node_modules/.bin:" + env_var("PATH")

port := "8765"
vnu := "ghcr.io/validator/validator@sha256:3f0f5a507c1b93960145f9ceb9df2981eb3e9b092444aae29cb941cfabf5e824"

# List the available recipes.
default:
    @just --list

# Install the toolchain, the locked dev dependencies and the test browser.
setup:
    mise install
    npm ci --ignore-scripts --no-audit --no-fund
    # CI runners also need Chromium's system libraries; a workstation already has them.
    if [[ -n "${CI:-}" ]]; then playwright install --with-deps chromium; else playwright install chromium; fi

# Format everything Prettier owns.
fmt:
    prettier --write .

# Check formatting, lint the JavaScript and the workflows.
lint:
    prettier --check .
    eslint .
    actionlint

# Validate the HTML with the W3C Nu Html Checker.
html:
    docker run --rm -v "$PWD:/src:ro" {{vnu}} vnu --errors-only --skip-non-html /src/index.html /src/404.html

# Check every link, including the game URLs in js/games.js.
links:
    lychee --no-progress --accept 200,204,206 --root-dir "$PWD" index.html 404.html README.md js/games.js

# Drive the real page in Chromium and audit it with axe.
test:
    playwright test

# Serve the site locally.
serve:
    @echo "http://127.0.0.1:{{port}}"
    python3 -m http.server {{port}} --bind 127.0.0.1

# Remove local scratch output.
clean:
    rm -rf node_modules test-results playwright-report

# Everything CI runs.
ci: setup lint html links test
