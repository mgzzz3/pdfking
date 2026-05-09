## Why

We are starting `pdf_king_web`, a browser-based PDF processing site (edit, modify, delete pages, merge, etc.). Before any feature work can land, we need a Vue 3 frontend skeleton with a TDD/SDD-friendly toolchain in place. Without this scaffold, every subsequent feature would re-litigate build setup, testing conventions, and project structure — slowing the team and producing inconsistent code.

## What Changes

- Initialize a Vue 3 + Vite + TypeScript project at the repo root with a conventional `src/` layout (entry, App shell, router, pages, components, composables, stores, services, types).
- Add Vue Router 4 with a placeholder home route and `pinia` for state management — no PDF features yet, only routing/state plumbing.
- Add Vitest + @vue/test-utils + jsdom for unit/component tests, with a sample failing-then-passing test that demonstrates the TDD loop on the placeholder home page.
- Add Playwright for end-to-end tests with a single smoke spec that loads the home page in a real browser.
- Add ESLint (vue + typescript) and Prettier with project config, plus `tsconfig.json` strict-mode for typechecking.
- Add npm scripts: `dev`, `build`, `preview`, `test`, `test:watch`, `test:e2e`, `lint`, `typecheck`.
- Document the SDD/TDD workflow contract in `README.md` (every behavior change starts as an OpenSpec proposal; every code change starts with a failing test).
- No PDF manipulation libraries are wired up in this change — `pdf-lib` / `pdfjs-dist` selection is deferred to the first feature change so we don't lock in a choice prematurely.

## Capabilities

### New Capabilities
- `app-shell`: Vue 3 application bootstrap, root component, router, store registration, and the placeholder home route that proves the shell renders.
- `dev-tooling`: Build/test/lint toolchain — Vite, Vitest, Playwright, ESLint, Prettier, TypeScript — and the npm scripts and config files that drive them.

### Modified Capabilities
<!-- None — this is the first change in a fresh repo; no existing specs to modify. -->

## Impact

- Affected code: creates `package.json`, `vite.config.ts`, `tsconfig*.json`, `index.html`, `src/**`, `tests/**`, `playwright.config.ts`, `.eslintrc.cjs`, `.prettierrc`, `README.md`. The repo currently contains only `.claude/` and `openspec/`, so nothing is overwritten.
- Dependencies (added): `vue`, `vue-router`, `pinia`, `vite`, `@vitejs/plugin-vue`, `typescript`, `vue-tsc`, `vitest`, `@vue/test-utils`, `jsdom`, `@playwright/test`, `eslint`, `eslint-plugin-vue`, `@typescript-eslint/*`, `prettier`.
- Toolchain: requires Node ≥ 20.19 (already present on dev machine per `which openspec` output).
- Workflow: establishes that all future feature work flows through OpenSpec proposals first, then failing tests, then implementation. This becomes the team contract going forward.
- Out of scope: no PDF library, no UI design system choice (Element Plus / Naive UI / custom), no backend, no auth, no deployment config — each is its own future change.
