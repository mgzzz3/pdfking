import { describe, expect, it } from 'vitest'
import { computeImagePlacement } from './imagePlacement'

const pageLetter = { width: 612, height: 792 }

describe('computeImagePlacement', () => {
  it('places a small image at its intrinsic size centered on the click', () => {
    const r = computeImagePlacement(300, 400, { width: 100, height: 50 }, pageLetter)
    expect(r.w).toBe(100)
    expect(r.h).toBe(50)
    expect(r.x).toBe(250)
    expect(r.y).toBe(375)
  })

  it('clamps the longer edge to 50% of the page longer edge, preserving aspect', () => {
    const r = computeImagePlacement(
      0,
      0,
      { width: 1000, height: 500 },
      pageLetter
    )
    const expectedScale = (pageLetter.height * 0.5) / 1000
    expect(r.w).toBeCloseTo(1000 * expectedScale, 5)
    expect(r.h).toBeCloseTo(500 * expectedScale, 5)
    expect(r.w / r.h).toBeCloseTo(2, 5)
  })

  it('clamps based on the longer page edge (height for portrait pages)', () => {
    const tall = { width: 100, height: 1000 }
    const r = computeImagePlacement(0, 0, tall, pageLetter)
    const longerEdgeMax = pageLetter.height * 0.5
    expect(Math.max(r.w, r.h)).toBeCloseTo(longerEdgeMax, 5)
  })

  it('returns the bottom-left corner as (x, y) so the image is centered on the click', () => {
    const r = computeImagePlacement(100, 200, { width: 40, height: 20 }, pageLetter)
    expect(r.x + r.w / 2).toBeCloseTo(100, 5)
    expect(r.y + r.h / 2).toBeCloseTo(200, 5)
  })

  it('handles zero-sized intrinsic gracefully', () => {
    const r = computeImagePlacement(50, 50, { width: 0, height: 0 }, pageLetter)
    expect(r.w).toBe(0)
    expect(r.h).toBe(0)
    expect(r.x).toBe(50)
    expect(r.y).toBe(50)
  })
})
