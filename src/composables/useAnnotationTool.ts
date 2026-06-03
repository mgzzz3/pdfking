import { ref } from 'vue'
import type { ImageFilePayload } from './useImageFile'

export type Tool = 'select' | 'text' | 'highlight' | 'draw' | 'image' | 'whiteout'

const activeTool = ref<Tool>('select')
const color = ref('#FFEB3B')
const strokeWidth = ref(2)
const fontSize = ref(14)
const highlightOpacity = ref(0.4)
const pendingImage = ref<ImageFilePayload | null>(null)
const selectedAnnotationId = ref<string | null>(null)
const whiteoutFill = ref('#FFFFFF')

export const useAnnotationTool = () => ({
  activeTool,
  color,
  strokeWidth,
  fontSize,
  highlightOpacity,
  pendingImage,
  selectedAnnotationId,
  whiteoutFill
})
