import { useCourse } from '../courseContext'
import useResourceNav from '../lib/useResourceNav'
import ResourceNav from './ResourceNav'

export default function CourseRouteNav({ mode = 'breadcrumbs' }) {
  const { courseId, displayName } = useCourse()
  const navigation = useResourceNav(courseId, displayName)
  return <ResourceNav {...navigation} showBreadcrumbs={mode === 'breadcrumbs'} showPager={mode === 'pager'} />
}
