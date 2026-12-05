import { Bell, Compass, House, LayoutDashboard } from 'lucide-react'
export const featureLinks = [
  { view: undefined, label: '首頁', Icon: House },
  { view: 'dashboard', label: '儀表板', Icon: LayoutDashboard },
  { view: 'explore', label: 'Explore', Icon: Compass },
  { view: 'notifications', label: 'Notifications', Icon: Bell },
] as const
