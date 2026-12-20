import * as m from '@/interfaces/app/i18n/generated/messages.js'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/interfaces/shadcn/components/ui/dialog'
import { useState } from 'react'
import type { ReactNode, RefObject } from 'react'
import { ResourceSearch } from './resource-search-search-resources.view'
import type { SearchHit } from '../../../../contexts/governance/contracts/iam-client.api'

/** Ephemeral global search; uses the same authorized source as the full search page. */
export function QuickSearch({
  subject,
  renderHit,
  renderFullSearch,
  finalFocus,
  onDismiss,
}: {
  subject: string
  renderHit: (hit: SearchHit) => ReactNode
  renderFullSearch: (term: string) => ReactNode
  finalFocus: RefObject<HTMLElement | null>
  onDismiss: () => void
}) {
  const [term, setTerm] = useState('')
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onDismiss()
      }}
    >
      <DialogContent
        finalFocus={finalFocus}
        className="max-h-[85dvh] overflow-y-auto sm:max-w-xl"
        onClick={(event) => {
          if (
            !event.ctrlKey &&
            !event.metaKey &&
            !event.shiftKey &&
            !event.altKey &&
            event.target instanceof Element &&
            event.target.closest('a[href]')
          )
            onDismiss()
        }}
      >
        <DialogHeader>
          <DialogTitle>{m.search()}</DialogTitle>
          <DialogDescription>{m.search_entities_description()}</DialogDescription>
        </DialogHeader>
        <ResourceSearch
          subject={subject}
          term={term}
          onSearch={setTerm}
          renderHit={renderHit}
          live
          focusOnMount
        />
        <div className="border-t pt-3 text-sm [&_a]:underline">{renderFullSearch(term)}</div>
      </DialogContent>
    </Dialog>
  )
}
