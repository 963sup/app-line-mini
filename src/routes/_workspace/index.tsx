import { createFileRoute } from '@tanstack/react-router'
import { isAccountId } from '../../contexts/account/contracts/index.ts'
import WorkspaceHome from './-workspace-home'

export const Route = createFileRoute('/_workspace/')({
  validateSearch: (
    raw,
  ): {
    term?: string
    profile?: string
    tab?: 'settings' | 'stars' | 'following' | 'followers'
    scoped?: boolean
    view?: 'dashboard' | 'explore' | 'notifications' | 'profile'
  } => {
    const view = raw.view
    // Router merges validated fields over inherited search. Clear rejected values explicitly.
    return {
      term:
        view === 'explore' && typeof raw.term === 'string' && raw.term.trim().length <= 128
          ? raw.term.trim() || undefined
          : undefined,
      profile: view === 'profile' && isAccountId(raw.profile) ? raw.profile : undefined,
      tab:
        view === 'profile' &&
        (raw.tab === 'settings' || raw.tab === 'stars' || raw.tab === 'following' || raw.tab === 'followers')
          ? raw.tab
          : undefined,
      scoped: view === 'explore' && raw.scoped === true ? true : undefined,
      view:
        view === 'dashboard' || view === 'explore' || view === 'notifications' || view === 'profile'
          ? view
          : undefined,
    }
  },
  component: WorkspaceHome,
})
