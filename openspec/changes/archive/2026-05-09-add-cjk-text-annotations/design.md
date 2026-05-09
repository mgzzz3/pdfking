## Context

The exporter currently uses `out.embedFont(StandardFonts.Helvetica)` once per export, and `bakeAnnotation` for `kind: 'text'` calls `page.drawText(...)` with that single font. `drawText` ultimately writes a `Tj` operator with the text encoded by the font's encoding — for Helvetica, that's WinAnsi (Latin-1 superset). Non-Latin-1 chars throw at encode time, so the editor preempts the failure by gating commits with `isLatin1`.

The user is Chinese-speaking and types CJK by default. Replacing the gate is one line; the real work is the font side: pdf-lib needs a TTF/OTF and `@pdf-lib/fontkit` to embed Unicode + subset it. We don't want to bundle a 5 MB CJK font into `dist/`. We do want the no-CJK case to stay zero-overhead and fully offline. Lazy-fetching the font from a CDN at export time threads that needle.

## Goals / Non-Goals

**Goals:**
- A user can type 中文/日本語/한국어 in a text annotation, see it in the editor, commit it, and have it appear in the exported PDF as native PDF text (selectable, searchable).
- The Latin-1 / English path is unchanged in code path, performance, bundle size, and offline behavior.
- The CJK font is fetched at most once per editor session and shared across exports.
- A failed fetch is non-fatal: the export still produces a downloadable PDF with the rest of the annotations baked in, and the user gets a non-blocking error identifying the affected annotations — same isolation pattern as image embed failures.
- Subsetting at embed time keeps the exported PDF size proportional to the unique glyphs used (a few KB for a typical annotation), not the whole 5 MB font.

**Non-Goals:**
- Bundling the CJK font into `dist/` (separate option, deliberately rejected — see Decisions).
- Multiple weights / italics — regular weight only.
- Font selection UI for text annotations — one default Latin font (Helvetica) and one default CJK font (Noto Sans SC). Mixed-script annotations use the CJK font for the whole string for layout simplicity.
- Caching the font bytes across browser sessions (no IndexedDB / Cache API integration in v1).
- Korean Hangul or Japanese Kana coverage beyond what Noto Sans SC happens to include — full Noto Sans CJK is much larger; users with heavy JP/KO load are accepted as a v1 limitation.

## Decisions

### Decision 1: Lazy CDN fetch over bundled or per-character subsetting

The font lives at a CDN URL and is fetched the first time export needs it. Cached in module memory for the rest of the session.

**Why over alternatives:**
- *Alternative A (bundle the TTF in `dist/`)*: simplest at export time, but every visitor pays the 3-5 MB download even if they never type CJK. Wrong default for a tool whose primary use is annotating English papers.
- *Alternative B (server-side per-character subsetting)*: smallest possible payload, but requires a backend, which the project explicitly does not have ("no backend, no upload, your files never leave the machine" — README).
- *Alternative C (lazy fetch from CDN)*: chosen. Pay the cost only when needed, no backend, embedding still subsets so the exported PDF is small.

### Decision 2: Noto Sans SC Subset OTF from jsDelivr (GitHub mirror)

The font URL is `https://cdn.jsdelivr.net/gh/notofonts/noto-cjk/Sans/SubsetOTF/SC/NotoSansSC-Regular.otf`. ~8 MB.

**Why over alternatives:**
- *Noto Sans SC* covers Simplified Chinese comprehensively and includes the Latin-1 range, so a mixed-script annotation renders end-to-end. Traditional Chinese / Japanese / Korean coverage is partial — acceptable for a v1 with one Chinese-speaking primary user, revisitable later by swapping the URL or adding script detection.
- *@fontsource/noto-sans-sc on npm* was the first choice but was rejected during implementation: v5+ of @fontsource ships only WOFF and WOFF2, neither of which fontkit can reliably parse for CJK subset embedding. The official notofonts/noto-cjk repo provides OTF files which fontkit handles natively.
- *jsDelivr's GitHub mirror* (`/gh/<user>/<repo>/<path>`) serves any file from a public GitHub repo with the same caching/CORS guarantees as the npm mirror — fits the same "no backend, no Google Fonts user-agent dance" constraint.
- *Regular weight only* keeps the per-fetch payload at ~8 MB. Annotations don't need bold/italic in v1.
- The hardcoded URL is a deliberate trade-off for simplicity. If jsDelivr is blocked we can pin to a Cloudflare-hosted mirror or unpkg later without changing the spec.

### Decision 3: Per-call dedupe via a shared `Promise<Uint8Array>`

The font loader keeps a module-level `Promise<Uint8Array> | null` cache. The first call kicks off `fetch().then(arrayBuffer)`, stores the promise, and returns it. Concurrent callers (e.g., two exports started in quick succession) await the same promise. On rejection, the cache is cleared so a retry can re-fetch.

**Why:** Module-level caching is the standard Vue/Vite pattern for "load this once per page". A `Promise` (rather than the resolved bytes) handles the concurrent-call case naturally without locks. Clearing on failure means a flaky network doesn't permanently brick CJK exports for the session.

### Decision 4: Embed once per export, full font (no subset)

When the exporter detects any non-Latin-1 text annotation, it calls `loadCjkFontBytes()` and then `out.embedFont(bytes, { subset: false })`. The resulting `PDFFont` is used for every non-Latin-1 text annotation in that export.

**Why subsetting was tried first and rejected:** `subset: true` was the original plan because it shrinks the font from ~8 MB to a few KB per export. In implementation testing it produced PDFs whose font dictionary used `CIDFontType0C` (CFF) FontFile3 entries — technically valid PDF but rendered as blank glyphs in macOS Preview and several other viewers. `subset: false` converts the source OTF outlines to a `CIDFontType2` (TrueType) FontFile2, which renders universally. The trade-off (every export with CJK content embeds the full ~8 MB font) is acceptable for the v1 use case and revisitable later if it becomes a real pain point — possible follow-ups include patching pdf-lib's CFF subsetter, switching to a TTF-source font when one becomes available for Simplified Chinese, or pre-computing a subset offline.

Embedding once per export (vs once per annotation) is still the pdf-lib idiom and mirrors how image dedupe works in this project.

### Decision 5: Mixed-script annotations use the CJK font for the whole string

If a single text annotation contains both `Hello` and `世界`, the whole annotation is drawn with the Noto Sans SC font (which covers Latin-1 too). We do not split per-glyph and shop fonts.

**Why:** Per-glyph font shopping requires shaping logic and produces visually inconsistent baselines unless done carefully. The Noto Sans SC Latin glyphs are perfectly usable; a single-font fallback is the right v1 trade-off for layout simplicity. Annotations that are pure Latin-1 still use Helvetica, so the common case is unaffected.

### Decision 6: Drop the editor-side commit gate entirely

`TextAnnotation.vue` no longer rejects non-Latin-1 input. The text input commits whatever the user typed, including emoji, RTL, etc.

**Why:** The new export path will draw whatever Noto Sans SC can render — the gate at commit time is now misleading (it would still say "not supported" even though export now works). For glyphs Noto Sans SC doesn't cover (rare emoji, some scripts), the export will draw a `.notdef` glyph (typically a hollow box) and the user can see-and-fix from the exported PDF. This is more honest than rejecting at commit.

## Risks / Trade-offs

- **CDN availability.** jsDelivr serves @fontsource files reliably, but corporate firewalls or some regional networks may block it. → Mitigation: failure is per-export and per-annotation isolated. Users behind blocked CDNs can still export Latin-1 annotations and will see a clear "could not load Chinese font, these annotations were skipped" message. Out of scope: a fallback URL list (could be added later as a one-line array).
- **First-CJK-export latency.** A 3-5 MB font fetch takes 2-10 seconds on typical broadband, longer on poor connections. → Mitigation: the export action is already a click-to-download with a loading state in `EditorView.vue` (`isExporting` ref + button `:loading`). The font fetch happens inside that loading window, so the user perceives a slightly longer export, not a frozen UI.
- **Subsetting glyph coverage.** If pdf-lib's subsetter has a bug for a specific glyph, the exported PDF may render an empty box for one character. → Mitigation: Noto Sans SC + pdf-lib subsetting is a well-trodden combination. Cross-checked by the manual verification step in the existing `add-pdf-image-stamp` change pattern. Not adding a sub-glyph fallback in v1.
- **Bundle size of `@pdf-lib/fontkit`.** The npm package adds ~150 KB minified to the export-path code-split chunk. → Acceptable; the existing export chunk is already ~480 KB so the relative impact is small, and it's only loaded on the editor route.
- **Editor-side `isLatin1` removal exposes other glyphs to "draw whatever Noto can render" behavior.** A user typing Cyrillic or rare CJK characters Noto Sans SC doesn't cover will see `.notdef` boxes in the export. → Acceptable for v1 with a Chinese-speaking primary user. The existing behavior (silent rejection) is worse — not better — for those users.
- **No persistence of font bytes across sessions.** A power user who exports CJK annotations many times across many tabs/sessions pays the fetch cost each session. → Acceptable; revisit with `caches.open()` if usage shows it matters.
