import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { QuickSearch } from '../../widgets/resource-search/resource-search-public.entry'
import { Link } from '@tanstack/react-router'
import type { RefObject } from 'react'
import { renderResourceLink } from './mini-app-resource-navigation.view'

export default function QuickSearchRoute({
  subject,
  selection,
  finalFocus,
  onDismiss,
}: {
  subject: string
  selection: { workspace?: string; team?: string }
  finalFocus: RefObject<HTMLElement | null>
  onDismiss: () => void
}) {
  return (
    <QuickSearch
      subject={subject}
      finalFocus={finalFocus}
      onDismiss={onDismiss}
      renderHit={(hit) => renderResourceLink(hit, selection)}
      renderFullSearch={(term) => (
        <Link to="/search" search={{ ...selection, term: term || undefined }} hash="search-input">
          {m.advanced_search()}
        </Link>
      )}
    />
  )
}
