import js from "@eslint/js";
import globals from "globals";

export default [
  {
    ignores: [
      "vendor/",
      "mockups/",
      ".superpowers/",
      "test-results/",
      "playwright-report/",
    ],
  },
  js.configs.recommended,
  {
    rules: {
      // `== null` is the one allowed loose comparison: null or undefined.
      eqeqeq: ["error", "always", { null: "ignore" }],
      "no-console": "error",
      "no-eval": "error",
      "no-implied-eval": "error",
      "no-new-func": "error",
      "no-var": "error",
      "prefer-const": "error",
      "no-unused-vars": "error",
    },
  },
  {
    files: ["js/**/*.js"],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ["*.mjs"],
    languageOptions: { globals: globals.node },
  },
  // tests run in Node but hand callbacks to the page, so they see both sets
  {
    files: ["tests/**/*.mjs"],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
  },
];
