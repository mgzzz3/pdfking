# PDF King

A browser-based PDF editor. Drop a PDF (or several), rearrange pages, rotate, delete, annotate (text / highlight / freehand draw / image stamps / whiteout), merge in more PDFs, split out a range, and download the result. Text annotations support Unicode including Chinese, Japanese, and Korean — the first export with non-Latin text fetches a Noto Sans SC subset from a public CDN (jsDelivr), then caches it for the rest of the session. Image stamps support PNG and JPEG: drag, resize (corners preserve aspect; hold Shift to free-resize), and the stamp is baked into the exported PDF as native embedded raster content. Whiteout lets you drag a filled rectangle in any color to visually mask part of the page; note that this is a visual overlay only — the underlying content remains in the source PDF, so it is not a substitute for true redaction. Everything runs in your browser — no backend, no upload, your files never leave the machine.

## Prerequisites

- **Node.js** ≥ 20.19 (verify with `node -v`)
- **npm** ≥ 10 (ships with Node 20)

## First-time setup

```sh
npm install
npx playwright install   # one-time; downloads browser binaries (~300 MB) for end-to-end tests
```

## Scripts

| Script              | What it does                                                                  |
| ------------------- | ----------------------------------------------------------------------------- |
| `npm run dev`       | Start the Vite dev server with HMR at `http://localhost:5173`.                |
| `npm run build`     | Type-check (`vue-tsc --noEmit`) and produce a production build into `dist/`.  |
| `npm run preview`   | Serve the production build at `http://localhost:4173`.                        |
| `npm test`          | Run the Vitest suite once (CI mode); exits non-zero on failure.               |
| `npm run test:watch`| Run Vitest in watch mode for the TDD inner loop.                              |
| `npm run test:e2e`  | Run Playwright end-to-end tests against `npm run preview`.                    |
| `npm run e2e:install` | Alias for `npx playwright install`.                                         |
| `npm run lint`      | Run ESLint over `src/` and `tests/`.                                          |
| `npm run format`    | Run Prettier in write mode over `src/` and `tests/`.                          |
| `npm run typecheck` | Run `vue-tsc --noEmit` (strict TypeScript, no emit).                          |

## Project structure

```
pdf_king_web/
├── index.html
├── package.json
├── vite.config.ts            # Vite + Vitest config (shared)
├── tsconfig.json             # strict, noUncheckedIndexedAccess, @ → src/
├── tsconfig.node.json        # for vite.config.ts / playwright.config.ts
├── playwright.config.ts
├── .eslintrc.cjs
├── .prettierrc
├── env.d.ts
├── openspec/                 # change proposals and specs (SDD source of truth)
├── src/
│   ├── main.ts               # bootstrap: Vue + Pinia + Router → mount #app
│   ├── App.vue               # root layout shell (<RouterView />)
│   ├── router/
│   │   └── index.ts          # createRouter + routes
│   ├── views/
│   │   ├── HomeView.vue      # placeholder home page
│   │   └── HomeView.spec.ts  # Vitest spec colocated with the view
│   ├── components/           # presentational components (empty)
│   ├── composables/          # reusable logic hooks (empty)
│   ├── stores/
│   │   └── app.ts            # Pinia store (placeholder, proves wiring)
│   ├── services/
│   │   └── pdf/              # future home for PDF service abstractions
│   ├── types/                # shared types (empty)
│   └── assets/               # static assets (empty)
└── tests/
    ├── setup.ts              # global Vitest setup
    └── e2e/
        └── home.spec.ts      # Playwright smoke test
```

## Workflow rules

This repository follows two non-negotiable workflow rules. They are enforced by team discipline (no commit hooks yet).

### 1. SDD — Spec-Driven Development

**Every behavior change MUST start as an OpenSpec proposal.** Before writing any code that adds or modifies a user-visible capability:

1. Run `/opsx:propose "<what you want to build>"` (or `openspec new change <name>`) to scaffold a change under `openspec/changes/<name>/`.
2. Fill in `proposal.md`, `design.md` (if non-trivial), `specs/**/*.md`, and `tasks.md`.
3. Validate with `openspec validate <name> --strict`.
4. Implement via `/opsx:apply <name>`, ticking tasks as you go.
5. Archive with `/opsx:archive <name>` once the change is merged.

Refactors and bug fixes that do not change a documented scenario do **not** require a proposal — but they still require tests (see TDD below).

### 2. TDD — Test-Driven Development

**Every code change MUST start with a failing test.** The canonical loop is:

1. **Red** — write a test that asserts the new behavior. Run `npm run test:watch`. Confirm it fails for the right reason (assertion failure, not import error). The "right reason" check matters: a test that fails because `HomeView.vue` doesn't exist yet is a perfectly fine red phase, but a test that fails because of a typo in the import path is not.
2. **Green** — write the minimum code to make the test pass. Don't over-engineer.
3. **Refactor** — clean up while keeping the test green. If you can't refactor without breaking the test, your test is too tied to implementation details — fix that first.

Use Vitest (`*.spec.ts` colocated next to the source) for unit and component tests. Use Playwright (`tests/e2e/*.spec.ts`) for behaviors that need a real browser — file uploads, downloads, canvas rendering, true URL navigation. If a test feels easier to write in Playwright than Vitest, that's a signal it belongs in Playwright.

The placeholder `src/views/HomeView.spec.ts` exists to demonstrate the loop and to fail-fast if Vitest itself stops working. Don't delete it without replacing it with an equivalent canary.

## What works today

- **Import** — drop or pick PDFs (one or many; up to 50 MB each). Multi-file imports concatenate.
- **View** — thumbnail rail + main page canvas, both rendered with `pdfjs-dist`.
- **Page operations** — rotate (0/90/180/270), drag-to-reorder, delete. Undo/redo with `Ctrl/Cmd+Z` and `Ctrl/Cmd+Shift+Z`.
- **Keyboard** — `R` rotate active page, `Delete`/`Backspace` delete active page (no-op when one page remains).
- **Annotations** — three tools: text (click to create, edit in place, blur or Enter commits), highlight (drag to draw a rectangle), draw (freehand strokes). Color and stroke-width are picked in the toolbar.
- **Merge** — `Add` button picks more PDFs and appends their pages.
- **Split** — `Split` button opens a range dialog and exports just those pages.
- **Export** — produces a new PDF that bakes in every operation and annotation, downloaded via a Blob URL. Uses `pdf-lib`.

## Stack

- **Vue 3 + Vite + TypeScript (strict)** — application framework and build.
- **Pinia** — document store (sources, page list, annotations, undo/redo log).
- **Vue Router 4** — `/` import landing, `/editor` editor view, catch-all redirects to `/`.
- **Element Plus** — UI component library, auto-imported via `unplugin-vue-components`. Theme overrides live in `src/styles/theme.css`.
- **pdfjs-dist** — page rendering (thumbnails + main canvas) inside a Web Worker.
- **pdf-lib** — manipulation and export. Lazy-loaded on first export.
- **@vueuse/core** — drag-drop, file dialog, lightweight composables.

## Limitations

- **Non-Latin annotation text is rejected.** `pdf-lib`'s standard fonts are Latin-1 only. CJK/Arabic/etc. text in a text annotation is blocked at commit time with a non-blocking error. CJK support requires `@pdf-lib/fontkit` and a TTF — a future change.
- **Password-protected PDFs are rejected at import.** Future change can wire `pdfjs-dist`'s password callback.
- **Imports are capped at 50 MB per file.** Larger files are rejected with a clear error to avoid OOM in the browser.
- **Annotation visual fidelity** — annotations are HTML/SVG in the editor and re-drawn via `pdf-lib` on export. They differ slightly between editor and exported PDF (different rasterizers, different font metrics). The product is correct (annotations land at the right positions) but not pixel-perfect.
- **No persistence across refresh** — if you reload the page, your edits are gone. A future change will add IndexedDB persistence.
- **No CI** — tests run locally on the honor system.

## Open questions / deferred decisions

- **Persistence** (`add-edit-persistence`) — IndexedDB-backed snapshot of edits.
- **CJK / Unicode annotation fonts** — requires bundling a TTF + `@pdf-lib/fontkit`.
- **Password support** — for protected PDFs, prompt for password via pdfjs's callback.
- **Annotation drag-to-reposition / resize** — current annotations are click-to-create only. Reposition/resize is a follow-up.
- **CI / GitHub Actions** — pipeline that runs `typecheck`, `lint`, `test`, `test:e2e` on PRs.
