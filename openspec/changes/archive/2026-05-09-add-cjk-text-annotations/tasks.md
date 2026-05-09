## 1. Editor: drop the Latin-1 commit gate

- [x] 1.1 Remove the `isLatin1` check, the associated `ElMessage.error` call, and the input-refocus branch in `src/components/TextAnnotation.vue#commit`.
- [x] 1.2 Remove the now-unused `isLatin1` helper from `TextAnnotation.vue`.
- [x] 1.3 Update `TextAnnotation.spec.ts` (or the relevant component spec, if any) so the test for "non-Latin text rejected" is replaced with a test that non-Latin text commits and updates the store. If no such spec exists, add a minimal one.

## 2. Font loader service

- [x] 2.1 Add `@pdf-lib/fontkit` to `dependencies` in `package.json` and run `npm install`.
- [x] 2.2 Create `src/services/pdf/cjkFont.ts` exporting:
  - `CJK_FONT_URL` constant pointing at `https://cdn.jsdelivr.net/npm/@fontsource/noto-sans-sc/files/noto-sans-sc-chinese-simplified-400-normal.ttf`.
  - `loadCjkFontBytes(): Promise<Uint8Array>` — module-level promise cache; on rejection clears the cache so a retry can re-fetch; returns the same promise to concurrent callers.
  - `__resetCjkFontCacheForTests()` — only callable from tests; clears the cache.
- [x] 2.3 Add `src/services/pdf/cjkFont.spec.ts`: happy path returns bytes; concurrent calls share one fetch; failure clears cache so a retry re-fetches; uses `vi.stubGlobal('fetch', ...)`.

## 3. Exporter: bake non-Latin-1 text with the CJK font

- [x] 3.1 In `src/services/pdf/exporter.ts`, register the fontkit instance via `out.registerFontkit(...)` once per export when needed.
- [x] 3.2 Define a helper `containsNonLatin1(text: string): boolean`.
- [x] 3.3 Walk all text annotations in `pagesToInclude` once; if any contain non-Latin-1, call `loadCjkFontBytes()` and `out.embedFont(bytes, { subset: true })` to obtain a `cjkFont`. On failure, set `cjkFont = null` and record one CJK-fetch error per affected annotation.
- [x] 3.4 In the `case 'text'` branch of `bakeAnnotation`, if the text contains non-Latin-1 chars and `cjkFont` is available, draw with `cjkFont`; if `cjkFont` is null (fetch failed) skip and rely on the pre-collected error list. Latin-1 text continues to use the pre-existing Helvetica path.
- [x] 3.5 Extend the `ExportResult` type with `cjkFontFetchErrors: { pageNumber: number; annotationId: string; reason: string }[]` (mirroring `imageEmbedErrors`). Surface them up through `exportPagesToBytes`.
- [x] 3.6 Add unit tests in `src/services/pdf/exporter.spec.ts`:
  - CJK text annotation produces a Tj operator and a `/F<n>` font reference for the embedded subset font (decode the content stream).
  - Latin-1-only export does not call `loadCjkFontBytes` (mock the loader).
  - Mixed-script annotation uses the CJK font for the whole string (single Tj using the CJK font).
  - Two exports in sequence call `loadCjkFontBytes` only once (because of module cache; or, if mocked per-test, assert the mock fires once per test setup with both exports awaiting it).
  - Font-fetch failure: returns `cjkFontFetchErrors` with the affected annotation ids, exported PDF still loads with the right page count, Latin-1 text annotation in the same export is still baked in.

## 4. useExport: surface CJK-fetch failures

- [x] 4.1 In `src/composables/useExport.ts`, extend `reportEmbedErrors`-style handling to also report `result.cjkFontFetchErrors` via `ElMessage.warning`, with a message like "Skipped N text annotations — CJK font could not be loaded: …".
- [x] 4.2 Update `src/composables/useExport.spec.ts` with a case that asserts the warning is surfaced when `cjkFontFetchErrors` is non-empty, and the download still proceeds.

## 5. Integration & polish

- [x] 5.1 Verify `npx vue-tsc --noEmit` passes after all changes.
- [x] 5.2 Verify `npx vitest run` passes (all existing 132 tests + new ones).
- [x] 5.3 Add a Playwright e2e test in `tests/e2e/cjk-text.spec.ts` that imports the sample PDF, adds a text annotation containing 中文, exports, and asserts the downloaded PDF contains a font subset (presence of `/Subtype /CIDFontType0` or `/Subtype /TrueType` font dict) — best-effort check, with a comment that the unit tests are the authoritative coverage.
- [ ] 5.4 Manually verify in the dev server: typing 中文 commits without an error, the input value is preserved across blur, exporting produces a PDF where the Chinese text is selectable (try selecting in Preview / Chrome / Adobe Reader).
- [x] 5.5 Update `README.md` feature list to mention CJK / Unicode text annotation support (with a note that the first export with CJK requires a network fetch).
