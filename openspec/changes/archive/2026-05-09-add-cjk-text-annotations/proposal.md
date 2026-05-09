## Why

Today the editor rejects any text annotation that contains characters outside the Latin-1 range, because the only embedded font is `StandardFonts.Helvetica`, which can encode only Latin-1. A Chinese-speaking user (the primary user of this product) hits this limit immediately: typing 中文 triggers a "Non-Latin annotation text is not yet supported" error, the input refuses to commit, and the annotation never makes it into the document — even though the editor is otherwise functional. This change removes that limit by lazily fetching a CJK-capable Unicode font from a CDN at export time and embedding it into the exported PDF.

## What Changes

- Remove the Latin-1 commit gate in `TextAnnotation.vue`. The text input commits whatever the user typed.
- At export time, scan text annotations. If any contain non-Latin-1 characters, fetch a Unicode CJK TTF (Noto Sans SC, regular weight) from a CDN at export time, embed it via `pdf-lib` + `@pdf-lib/fontkit` with subsetting enabled, and use it to draw those text annotations. Latin-1-only annotations continue to use the existing built-in Helvetica path so the no-CJK case stays small and offline-capable.
- Cache the fetched font bytes for the lifetime of the editor session (subsequent exports do not re-fetch).
- If the fetch fails (offline / CDN down), surface a non-blocking error message identifying which annotations could not be exported, and continue exporting the rest of the document — same isolation pattern that image embeds use.
- Update the existing `Non-Latin text rejected with message` requirement in `pdf-annotations` to reflect the new behavior, and add an `pdf-export` requirement for the CJK embed step (including the fetch-failure fallback).

## Capabilities

### New Capabilities

(none — extends existing annotation and export capabilities)

### Modified Capabilities

- `pdf-annotations`: replace the "non-Latin text rejected" requirement with one that allows any Unicode text in a text annotation; the rejection at commit time goes away.
- `pdf-export`: extend the export step that bakes text annotations to handle non-Latin-1 text by lazily fetching and embedding a CJK Unicode font; add a new requirement covering the fetch-failure fallback.

## Impact

- **Code**:
  - `src/components/TextAnnotation.vue` — drop the `isLatin1` commit gate and the associated error message.
  - `src/services/pdf/exporter.ts` — split the text-annotation bake path: Latin-1 text uses Helvetica (no change), non-Latin-1 text uses the lazily-loaded Unicode font.
  - New `src/services/pdf/cjkFont.ts` — fetch + cache the Unicode font bytes, exported as `loadCjkFontBytes()`. Module-level cache so concurrent calls share one fetch.
  - `src/composables/useExport.ts` — surface CJK-font-fetch failures in the same partial-success channel as image embed failures.
- **Dependencies**: add `@pdf-lib/fontkit`. No new bundled assets — the font is fetched at runtime from a public CDN.
- **CDN choice**: jsDelivr-hosted official notofonts/noto-cjk OTF (`https://cdn.jsdelivr.net/gh/notofonts/noto-cjk/Sans/SubsetOTF/SC/NotoSansSC-Regular.otf`). ~8 MB. Subsetted at embed time so the exported PDF only contains glyphs actually used. (Note: the @fontsource npm package was rejected because v5+ ships only WOFF/WOFF2, which fontkit cannot reliably embed for CJK subsets.)
- **Trade-offs**: first export with non-Latin text is slower (network round trip); offline use degrades to a non-blocking error for those annotations. Existing Latin-1-only flows stay unchanged in performance and offline behavior.
- **Tests**: new unit tests for the font loader (mock fetch, dedupe concurrent calls), the exporter's CJK branch (mock the loader), and `useExport` partial-failure surfacing for font-fetch failures.
