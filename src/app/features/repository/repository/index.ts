import { createElement, lazy } from 'react'
import type { SidebarProps } from './sidebar-repositories'

const PersonalSidebar = lazy(() => import('./personal-sidebar'))
const OrganizationSidebar = lazy(() => import('./sidebar-repositories'))

export function SidebarRepositories(props: SidebarProps) {
  return createElement(
    props.subject === props.ownerId ? PersonalSidebar : OrganizationSidebar,
    props,
  )
}
