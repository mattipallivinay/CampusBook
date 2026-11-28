import { BookOpen, BrainCircuit, ClipboardList, FileText, GraduationCap, LayoutDashboard, Library, Settings, ShoppingBag, Upload } from 'lucide-react'
import type { UserProfile } from '../services/settingsService'

export const navigation: {
  path: string
  label: string
  icon: typeof BookOpen
  roles?: UserProfile['role'][]
}[] = [
  { path: '/dashboard', label: 'Overview', icon: LayoutDashboard },
  { path: '/courses', label: 'My Courses', icon: GraduationCap, roles: ['STUDENT'] },
  { path: '/course-catalog', label: 'Course Catalog', icon: Library },
  { path: '/resources', label: 'Study Resources', icon: FileText },
  { path: '/faculty-resources', label: 'Upload Resources', icon: Upload, roles: ['FACULTY', 'ADMIN'] },
  { path: '/ai-assistant', label: 'AI Tutor', icon: BrainCircuit },
  { path: '/quizzes', label: 'Course Quizzes', icon: ClipboardList },
  { path: '/marketplace', label: 'Book Marketplace', icon: ShoppingBag },
  { path: '/settings', label: 'Account', icon: Settings },
]
