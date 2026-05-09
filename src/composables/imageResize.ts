export type Rect = { x: number; y: number; w: number; h: number }

export type Handle =
  | 'nw'
  | 'n'
  | 'ne'
  | 'e'
  | 'se'
  | 's'
  | 'sw'
  | 'w'

export type ResizeOptions = {
  preserveAspect: boolean
  minSize?: number
}

const MIN = 4

export const resizeRect = (
  start: Rect,
  handle: Handle,
  dx: number,
  dy: number,
  options: ResizeOptions
): Rect => {
  const minSize = options.minSize ?? MIN
  let { x, y, w, h } = start
  const ratio = start.w === 0 || start.h === 0 ? 1 : start.w / start.h

  // dx/dy are deltas in PDF user-space (y is up). Top edge moves the y+h boundary; bottom edge moves the y boundary.
  switch (handle) {
    case 'e': {
      w = Math.max(minSize, start.w + dx)
      break
    }
    case 'w': {
      const newW = Math.max(minSize, start.w - dx)
      x = start.x + (start.w - newW)
      w = newW
      break
    }
    case 'n': {
      // Top edge — in PDF user-space (y up), top of the rect is y + h
      h = Math.max(minSize, start.h + dy)
      break
    }
    case 's': {
      const newH = Math.max(minSize, start.h - dy)
      y = start.y + (start.h - newH)
      h = newH
      break
    }
    case 'ne': {
      w = Math.max(minSize, start.w + dx)
      h = Math.max(minSize, start.h + dy)
      if (options.preserveAspect) {
        const sw = w / start.w
        const sh = h / start.h
        const s = Math.max(sw, sh)
        w = Math.max(minSize, start.w * s)
        h = Math.max(minSize, start.h * s)
      }
      break
    }
    case 'nw': {
      const newW = Math.max(minSize, start.w - dx)
      const newH = Math.max(minSize, start.h + dy)
      let fw = newW
      let fh = newH
      if (options.preserveAspect) {
        const sw = newW / start.w
        const sh = newH / start.h
        const s = Math.max(sw, sh)
        fw = Math.max(minSize, start.w * s)
        fh = Math.max(minSize, start.h * s)
      }
      x = start.x + (start.w - fw)
      w = fw
      h = fh
      break
    }
    case 'se': {
      const newW = Math.max(minSize, start.w + dx)
      const newH = Math.max(minSize, start.h - dy)
      let fw = newW
      let fh = newH
      if (options.preserveAspect) {
        const sw = newW / start.w
        const sh = newH / start.h
        const s = Math.max(sw, sh)
        fw = Math.max(minSize, start.w * s)
        fh = Math.max(minSize, start.h * s)
      }
      y = start.y + (start.h - fh)
      w = fw
      h = fh
      break
    }
    case 'sw': {
      const newW = Math.max(minSize, start.w - dx)
      const newH = Math.max(minSize, start.h - dy)
      let fw = newW
      let fh = newH
      if (options.preserveAspect) {
        const sw = newW / start.w
        const sh = newH / start.h
        const s = Math.max(sw, sh)
        fw = Math.max(minSize, start.w * s)
        fh = Math.max(minSize, start.h * s)
      }
      x = start.x + (start.w - fw)
      y = start.y + (start.h - fh)
      w = fw
      h = fh
      break
    }
  }

  // Suppress unused-ratio warning (kept for parity / future use).
  void ratio
  return { x, y, w, h }
}
