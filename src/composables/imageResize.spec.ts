import { describe, expect, it } from 'vitest'
import { resizeRect } from './imageResize'

const r = { x: 100, y: 100, w: 200, h: 100 }

describe('resizeRect', () => {
  it('east handle changes width only', () => {
    const out = resizeRect(r, 'e', 50, 0, { preserveAspect: false })
    expect(out).toEqual({ x: 100, y: 100, w: 250, h: 100 })
  })

  it('west handle moves left edge and shrinks width', () => {
    const out = resizeRect(r, 'w', 30, 0, { preserveAspect: false })
    expect(out).toEqual({ x: 130, y: 100, w: 170, h: 100 })
  })

  it('north handle (PDF y-up) grows the top edge', () => {
    const out = resizeRect(r, 'n', 0, 40, { preserveAspect: false })
    expect(out).toEqual({ x: 100, y: 100, w: 200, h: 140 })
  })

  it('south handle moves bottom edge and shrinks height (PDF y-up)', () => {
    const out = resizeRect(r, 's', 0, 30, { preserveAspect: false })
    expect(out).toEqual({ x: 100, y: 130, w: 200, h: 70 })
  })

  it('NE corner with aspect preserved scales both dimensions by the same factor', () => {
    const out = resizeRect(r, 'ne', 100, 0, { preserveAspect: true })
    // 2:1 ratio. dx=100 → newW = 300; aspect lock → newH = 150
    expect(out.w / out.h).toBeCloseTo(2, 5)
    expect(out.w).toBe(300)
    expect(out.h).toBe(150)
  })

  it('NE corner without aspect lock changes dimensions independently', () => {
    const out = resizeRect(r, 'ne', 50, 100, { preserveAspect: false })
    expect(out.w).toBe(250)
    expect(out.h).toBe(200)
  })

  it('SW corner with aspect preserved keeps the NE corner anchored', () => {
    const out = resizeRect(r, 'sw', -50, -50, { preserveAspect: true })
    // Anchor: top-right corner (x+w, y+h) = (300, 200) should stay put
    expect(out.x + out.w).toBe(300)
    expect(out.y + out.h).toBe(200)
    expect(out.w / out.h).toBeCloseTo(2, 5)
  })

  it('clamps to minimum size on aggressive shrink', () => {
    const out = resizeRect(r, 'e', -1000, 0, { preserveAspect: false })
    expect(out.w).toBeGreaterThanOrEqual(4)
  })
})
