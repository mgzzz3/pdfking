// Noto Sans SC Subset (Simplified Chinese only) OTF — ~8 MB.
// @fontsource v5+ ships only WOFF/WOFF2 which fontkit cannot reliably embed for CJK subsets,
// so we pull the OTF directly from the official notofonts repo via jsDelivr's GitHub mirror.
export const CJK_FONT_URL =
  'https://cdn.jsdelivr.net/gh/notofonts/noto-cjk/Sans/SubsetOTF/SC/NotoSansSC-Regular.otf'

let cache: Promise<Uint8Array> | null = null

export const loadCjkFontBytes = (): Promise<Uint8Array> => {
  if (cache) return cache
  const promise = (async () => {
    const response = await fetch(CJK_FONT_URL)
    if (!response.ok) {
      throw new Error(`CJK font fetch failed: ${response.status} ${response.statusText}`)
    }
    const buf = await response.arrayBuffer()
    return new Uint8Array(buf)
  })()
  cache = promise
  promise.catch(() => {
    if (cache === promise) cache = null
  })
  return promise
}

export const __resetCjkFontCacheForTests = (): void => {
  cache = null
}
