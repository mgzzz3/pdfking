## Context

`pdf_king_web` is a greenfield repository. Today it contains only `.claude/` and `openspec/` — no `package.json`, no source. The product goal is a browser-based PDF editing site (page edit/delete, document merge, etc.), and the team has chosen Vue 3 with a Spec-Driven Development (SDD) + Test-Driven Development (TDD) workflow. SDD is already enforced by the OpenSpec tooling in this repo; TDD will be enforced by convention plus a test runner that's wired into the dev loop.

This change establishes the skeleton: tooling, project layout, and a placeholder home route that proves the stack runs end-to-end. PDF processing libraries are deliberately deferred — choosing `pdf-lib` vs `pdfjs-dist` vs a Wasm option is a real decision that should ride with the first PDF feature, not with scaffolding.

Constraints:
- Node ≥ 20.19 (already on the dev machine).
- Must work offline-first eventually (PDF editing in-browser), so the architecture should not assume a backend exists.
- Team uses macOS / zsh; Playwright must install browsers on first run without manual steps beyond `npx playwright install`.

## Goals / Non-Goals

**Goals:**
- A `npm run dev` that boots a Vite dev server with hot reload and renders a placeholder home page.
- A `npm test` that runs Vitest unit/component tests against the placeholder page and exits non-zero on failure (so the TDD red→green loop works out of the box).
- A `npm run test:e2e` that runs at least one Playwright smoke test against `npm run preview`.
- A typed (`strict: true`), linted (ESLint + Prettier) project where the test, typecheck, and lint commands are first-class npm scripts.
- A documented contract in `README.md`: every behavior change starts with an OpenSpec proposal; every code change starts with a failing test.
- A directory layout that anticipates the PDF domain (`src/services/pdf/`, `src/stores/document.ts`, etc.) without yet implementing it — so the first feature change has obvious homes for code.

**Non-Goals:**
- Choosing a PDF library. Deferred to the first PDF feature change.
- Choosing a UI component library (Element Plus / Naive UI / custom Tailwind). Deferred — the home page uses plain HTML/CSS so we don't bake in a choice.
- Authentication, user accounts, backend services, persistence beyond `localStorage` placeholders.
- CI configuration, deployment targets, Docker. Each is its own future change.
- i18n. The home page text is English-only for now; i18n setup is a future change.
- Wiring `pinia-plugin-persistedstate` or any storage adapter. We register Pinia but do not persist yet.

## Decisions

### Build tool: Vite

**Choice:** Vite 5 with `@vitejs/plugin-vue`.

**Rationale:** Vite is the default for new Vue 3 projects, has the fastest dev-server start, and is what the official `create-vue` template ships. It plays well with Vitest (shared config) and Playwright (`vite preview` is the canonical e2e target).

**Alternatives considered:**
- *Webpack*: heavier config, slower HMR, no shared transformer with our test runner. Rejected.
- *Nuxt 3*: gives SSR/routing/data-fetching out of the box, but we don't need SSR for a client-side PDF editor and Nuxt's conventions would constrain how we structure the OpenSpec capabilities. Rejected for now; can be revisited if SEO becomes a goal.

### Language: TypeScript with `strict: true`

**Choice:** TypeScript everywhere (`.vue` SFCs use `<script setup lang="ts">`), `tsconfig.json` extends `@vue/tsconfig/tsconfig.dom.json` and sets `strict: true`, `noUncheckedIndexedAccess: true`.

**Rationale:** PDF data structures (page trees, byte buffers, transform matrices) are exactly the kind of thing where strict typing catches bugs early. Strict from day one is much cheaper than retrofitting.

**Alternatives considered:**
- *JavaScript + JSDoc*: lighter, but loses inference quality and editor experience for a domain that's heavy on types. Rejected.

### State management: Pinia

**Choice:** Pinia, registered in `main.ts`. No stores defined yet; the file `src/stores/.gitkeep` (or a placeholder `src/stores/app.ts` with a `useAppStore` exporting one piece of state used by the home page) confirms the wiring.

**Rationale:** Pinia is the official Vue 3 store; lighter than Vuex, fully typed, composable-friendly. PDF documents will need cross-component state (current document, undo stack, selection) — having Pinia in place avoids retrofitting later.

**Alternatives considered:**
- *Composables only (no store library)*: works for small apps, but the planned undo/redo stack and multi-document state will be cleaner with a proper store. Rejected.
- *Vuex*: legacy. Rejected.

### Routing: Vue Router 4 with history mode

**Choice:** `vue-router@4`, `createWebHistory()`, one route: `/` → `HomeView.vue`.

**Rationale:** Even with one route today, having the router in place means the first feature change ("editor view", "merge view") only adds routes — it doesn't introduce routing.

### Test runner: Vitest + @vue/test-utils + jsdom

**Choice:** Vitest as the unit/component test runner, jsdom as the DOM, `@vue/test-utils` for mounting components. Test files colocated next to source as `*.spec.ts`. A separate `tests/setup.ts` wires global test config.

**Rationale:** Vitest shares Vite's config and transformer, so a component tests the same way it runs. jsdom is sufficient for component tests; Playwright covers real-browser concerns.

**Alternatives considered:**
- *Jest*: needs a separate Vue transformer, slower, and increasingly out of step with Vite-first projects. Rejected.
- *Cypress component testing*: real-browser fidelity but much slower in the inner loop, which would hurt TDD cadence. Rejected; Playwright covers our real-browser needs at the e2e layer.

### E2E: Playwright

**Choice:** `@playwright/test` with config in `playwright.config.ts`. One smoke spec at `tests/e2e/home.spec.ts`. `webServer` config runs `vite preview`.

**Rationale:** PDF editors will need real-browser e2e (file uploads, downloads, canvas rendering). Playwright handles all of these; Cypress's file-handling story is weaker.

### Linting & formatting: ESLint + Prettier

**Choice:** ESLint with `eslint-plugin-vue` + `@typescript-eslint`, Prettier for formatting, `eslint-config-prettier` to disable conflicting rules. No `--fix` on save by default; a `npm run lint` script and a `npm run format` script.

**Rationale:** Standard, well-understood, low-controversy.

### Project layout

```
pdf_king_web/
├── index.html
├── package.json
├── vite.config.ts
├── tsconfig.json
├── tsconfig.node.json
├── playwright.config.ts
├── .eslintrc.cjs
├── .prettierrc
├── .gitignore
├── README.md
├── src/
│   ├── main.ts                 # bootstrap: createApp, router, pinia, mount
│   ├── App.vue                 # root layout shell (<RouterView />)
│   ├── router/
│   │   └── index.ts            # createRouter + routes array
│   ├── views/
│   │   └── HomeView.vue        # placeholder home page
│   ├── components/             # reusable, presentational components (empty)
│   ├── composables/            # reusable logic hooks (empty)
│   ├── stores/                 # Pinia stores (one placeholder app.ts)
│   ├── services/
│   │   └── pdf/                # future home for PDF service abstractions (empty + .gitkeep)
│   ├── types/                  # shared types (empty + .gitkeep)
│   └── assets/                 # static assets (empty)
└── tests/
    ├── setup.ts                # global Vitest setup
    └── e2e/
        └── home.spec.ts        # Playwright smoke test
```

**Rationale:** Folders that exist now but aren't populated yet (`services/pdf/`, `composables/`) are scaffolded with `.gitkeep` so the first PDF feature has an obvious home. The split between `views/` (route-bound pages) and `components/` (reusable bits) matches the official Vue style guide.

### Workflow contract: SDD + TDD

The `README.md` will codify two rules the rest of this codebase will operate under:

1. **SDD**: every behavior change begins with an OpenSpec change at `openspec/changes/<name>/`. Code changes without a corresponding spec change are limited to refactors and bug fixes within existing scenarios.
2. **TDD**: every code change begins with a failing Vitest spec (or Playwright spec for e2e-shaped behavior). The placeholder `HomeView.spec.ts` exists to demonstrate the loop and to fail-fast if Vitest stops working.

These rules are not enforced by tooling in this change (no commit hook, no CI gate). They are enforced by team discipline. A future change can add a hook — that decision deserves its own proposal.

## Risks / Trade-offs

- **[Choosing tools without the first feature]** → We're locking in Vue Router and Pinia before we know if a feature truly needs them. **Mitigation:** both libraries are tiny, official, and trivially removable; the cost of "we never used Pinia" is one `npm uninstall`.
- **[Playwright browser download is slow on first run]** → first `npm install` doesn't download browsers; developers must run `npx playwright install` separately, which is a footgun. **Mitigation:** the README documents this clearly under "First-time setup", and we add a `npm run e2e:install` alias so the command is discoverable.
- **[jsdom can't render canvas]** → future PDF rendering tests will need real browsers. **Mitigation:** that's what Playwright is for. Component tests that touch canvas will be e2e tests, not Vitest tests; the README documents this split.
- **[No CI yet]** → tests can rot if no one runs them. **Mitigation:** documented as out-of-scope and tracked as the natural next change after this one merges.
- **[Vitest strict mode + jsdom edge cases]** → e.g., `IntersectionObserver` is missing in jsdom; the first time we use it, tests will fail mysteriously. **Mitigation:** `tests/setup.ts` is the place to add polyfills as needed; documented in README's testing section.
- **[Deferred PDF library choice may surprise us]** → if `pdf-lib` turns out to be wrong (e.g., insufficient rendering fidelity) we may need `pdfjs-dist` too, doubling bundle size. **Mitigation:** the first PDF feature change is required to evaluate at least two libraries in its design.md before picking one; this is a process commitment, not a code one.

## Migration Plan

Not applicable — greenfield. Steps to land:

1. Merge this change.
2. Run `npm install` and `npx playwright install`.
3. Run `npm test` (should pass on the placeholder spec) and `npm run dev` (should render the home page) to verify.
4. Begin the next OpenSpec change for the first real feature (likely `pdf-upload-and-view`).

Rollback: `git revert` the merge; nothing has been deployed.

## Open Questions

- **UI library:** Element Plus, Naive UI, Tailwind + headless components, or hand-rolled? Defer until the first feature surfaces a real UI need. The home page in this scaffold uses plain HTML/CSS so the choice stays open.
- **PDF library:** `pdf-lib` (manipulation), `pdfjs-dist` (rendering), or both? Deferred to the first PDF feature change.
- **Persistence:** does in-progress edit state survive a refresh? `localStorage`, IndexedDB, or none? Deferred until the first edit feature.
- **Path alias:** add `@` → `src/` now? Recommend yes (cheap, conventional); will be included unless the team objects.
