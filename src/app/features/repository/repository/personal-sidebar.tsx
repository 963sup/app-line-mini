import { useRepositoryList } from './repository-directory'
import { RepositorySidebar } from './sidebar-repositories'
import type { SidebarProps } from './sidebar-repositories'

export default function PersonalSidebar(props: SidebarProps) {
  const directory = useRepositoryList(props.subject, props.ownerId)
  return <RepositorySidebar {...props} directory={directory} />
}
