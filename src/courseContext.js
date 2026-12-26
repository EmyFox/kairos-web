import { createContext, useContext } from 'react'

export const CourseContext = createContext({
  course: null,
  courseId: null,
  modules: [],
  pages: [],
  assignments: [],
  device: 'desktop',
  mode: null, // 'anotar' | 'comentar' | null
  setMode: () => {},
  presetStatus: 'pendiente',
  setPresetStatus: () => {},
  onAnnotationCreated: () => {},
  openBlockEditor: () => {},
  closeBlockEditor: () => {},
  openFilePreview: () => {},
  pendingAnnotationTarget: null,
  completeAnnotationNavigation: () => {},
  failAnnotationNavigation: () => {},
  cancelAnnotationNavigation: () => {},
  annotationOrders: {},
  registerAnnotationOrder: () => {},
  commentFocus: null,
  setCommentFocus: () => {},
  summary: null,
  displayName: '',
  contentZoom: 100,
  annotationRevision: 0,
})

export const useCourse = () => useContext(CourseContext)
