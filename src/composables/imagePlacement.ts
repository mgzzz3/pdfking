export type Size = { width: number; height: number }

export type Rect = { x: number; y: number; w: number; h: number }

export const computeImagePlacement = (
  clickX: number,
  clickY: number,
  intrinsic: Size,
  pageSize: Size
): Rect => {
  const longerEdgeMax = Math.max(pageSize.width, pageSize.height) * 0.5
  const longerEdgeIntrinsic = Math.max(intrinsic.width, intrinsic.height)
  const scale =
    longerEdgeIntrinsic > longerEdgeMax && longerEdgeIntrinsic > 0
      ? longerEdgeMax / longerEdgeIntrinsic
      : 1
  const w = intrinsic.width * scale
  const h = intrinsic.height * scale
  return {
    x: clickX - w / 2,
    y: clickY - h / 2,
    w,
    h
  }
}
