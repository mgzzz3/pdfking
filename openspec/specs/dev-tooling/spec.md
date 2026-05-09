# dev-tooling Specification

## Purpose
TBD - created by archiving change scaffold-vue3-framework. Update Purpose after archive.
## Requirements
### Requirement: Project manifest and scripts

The repository SHALL contain a `package.json` at the repository root that declares the project as an ES module (`"type": "module"`) and exposes the following npm scripts, each runnable from a clean clone after `npm install`:

- `dev` — start the Vite dev server with HMR.
- `build` — produce a production build into `dist/` after running type-check.
- `preview` — serve the production build locally.
- `test` — run Vitest once in CI mode and exit non-zero on failure.
- `test:watch` — run Vitest in watch mode for the TDD inner loop.
- `test:e2e` — run Playwright tests against the previewed production build.
- `lint` — run ESLint over `src/` and `tests/`.
- `format` — run Prettier in write mode.
- `typecheck` — run `vue-tsc --noEmit`.

#### Scenario: Scripts are present and runnable

- **WHEN** a contributor runs any one of the listed npm scripts on a clean clone after `npm install` (and `npx playwright install` for `test:e2e`)
- **THEN** the script executes its declared tool with the expected exit code semantics (0 on success, non-zero on failure) and does not error with "missing script"

#### Scenario: Test command fails when a test fails

- **WHEN** a Vitest spec contains an assertion that fails
- **THEN** `npm test` exits with a non-zero status code and prints the failing assertion

### Requirement: TypeScript strict mode

The project SHALL use TypeScript with `strict: true` and `noUncheckedIndexedAccess: true` configured in `tsconfig.json`, and `vue-tsc --noEmit` SHALL pass on a clean checkout.

#### Scenario: Typecheck passes on a clean repo

- **WHEN** a contributor runs `npm run typecheck` on the scaffolded code
- **THEN** the command exits 0 and reports no errors

#### Scenario: Strict-mode violations are caught

- **WHEN** code is added that assigns `undefined` to a parameter typed as a non-optional `string`
- **THEN** `npm run typecheck` exits non-zero and identifies the offending file and line

### Requirement: Unit and component testing with Vitest

The project SHALL use Vitest with `@vue/test-utils` and the `jsdom` environment for unit and component tests. A test file `src/views/HomeView.spec.ts` SHALL exist that asserts `HomeView` renders the application title `PDF King`.

#### Scenario: Sample component test passes

- **WHEN** `npm test` runs against the scaffolded code
- **THEN** at least one test executes, all tests pass, and the output reports `HomeView` as a tested component

#### Scenario: TDD red phase is observable

- **WHEN** a developer modifies the `HomeView.spec.ts` to assert text that is not present in `HomeView.vue`
- **THEN** `npm test` exits non-zero and the failure message points at the failing assertion in `HomeView.spec.ts`

### Requirement: End-to-end smoke test with Playwright

The project SHALL include `@playwright/test` configured in `playwright.config.ts`, with at least one e2e spec at `tests/e2e/home.spec.ts` that loads the home page in a real browser and asserts visible content. The Playwright config SHALL launch `vite preview` automatically before the run via its `webServer` option.

#### Scenario: Smoke test passes against the preview server

- **WHEN** a contributor runs `npm run test:e2e` after `npx playwright install`
- **THEN** Playwright starts `vite preview`, opens the home page in a Chromium browser, asserts the text `PDF King` is visible, and exits 0

### Requirement: Linting and formatting

The project SHALL include ESLint configured for Vue 3 + TypeScript and Prettier configured for the project, such that `npm run lint` and `npm run format` operate over `src/` and `tests/`. ESLint and Prettier rule sets SHALL NOT conflict with each other.

#### Scenario: Lint passes on the scaffolded code

- **WHEN** a contributor runs `npm run lint` on a fresh checkout
- **THEN** the command exits 0 with no errors and no warnings

#### Scenario: Lint catches violations

- **WHEN** code is added that violates a configured rule (e.g. an unused variable in a `.ts` file)
- **THEN** `npm run lint` exits non-zero and identifies the offending file and rule

### Requirement: Workflow documentation

The repository SHALL contain a `README.md` at the root that documents:

- First-time setup commands (`npm install`, `npx playwright install`).
- The full list of npm scripts and what each one does.
- The SDD rule: every behavior change MUST start as an OpenSpec proposal under `openspec/changes/`.
- The TDD rule: every code change MUST start with a failing test (Vitest for unit/component, Playwright for e2e), and the developer MUST observe the test fail before making it pass.

#### Scenario: README documents the workflow contract

- **WHEN** a new contributor reads `README.md`
- **THEN** they can locate, in distinct sections, the setup steps, the script reference, the SDD rule, and the TDD rule

### Requirement: Project layout

The repository SHALL be organized with the following top-level directories: `src/` (application code), `tests/` (cross-cutting test setup and e2e tests), and `openspec/` (already present). Inside `src/`, the directories `views/`, `components/`, `composables/`, `stores/`, `services/pdf/`, `router/`, and `types/` SHALL exist (using `.gitkeep` files where empty) so the first feature change has obvious homes for new code.

#### Scenario: Required directories exist

- **WHEN** a contributor inspects the repository after this change is applied
- **THEN** every listed directory exists and is tracked in version control

