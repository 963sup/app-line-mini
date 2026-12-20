import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import type { ReactNode } from 'react'
import { ReadFailure } from '@/interfaces/app/feedback/feedback-read-failure.view'
import type { SearchHit } from '../../../../contexts/governance/contracts/iam-client.api'
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from '@/interfaces/shadcn/components/ui/empty'
import { ResourceRow } from '../resource-row/resource-row-public.entry'
import {
  SearchForm,
  SearchTools,
  useResourceSearch,
} from '../../features/account/search/account-search.entry'
import type { SearchOptions } from '../../features/account/search/account-search.entry'

export function ResourceSearch({
  subject,
  ownerId,
  term,
  onSearch,
  renderHit,
  kind,
  live = false,
  focusOnMount = false,
  options,
}: {
  subject: string
  ownerId?: string
  term: string
  onSearch: (term: string, replace?: boolean) => void
  renderHit: (hit: SearchHit) => ReactNode
  kind?: SearchHit['kind']
  live?: boolean
  focusOnMount?: boolean
  options?: SearchOptions
}) {
  const { query, hits } = useResourceSearch(
    subject,
    term,
    ownerId,
    options?.kind ?? kind,
    options?.sort,
  )
  return (
    <div role="region" className="grid min-w-0 gap-4" aria-label={m.search_resources()}>
      <SearchForm
        key={JSON.stringify([subject, ownerId, kind])}
        term={term}
        live={live}
        focusOnMount={focusOnMount}
        label={kind === 'account' ? m.account_name() : m.account_repo_project_name()}
        onSearch={onSearch}
        refetch={() => void query.refetch()}
      />
      {options && <SearchTools key={subject} subject={subject} term={term} options={options} />}
      {term &&
        (query.isFetching ? (
          <p role="status">{m.searching()}</p>
        ) : query.isError ? (
          <ReadFailure message={failureText(query.error)} onRetry={() => void query.refetch()} />
        ) : hits?.length ? (
          <ul className="resource-list">
            {hits.map((hit) => (
              <ResourceRow
                key={JSON.stringify([hit.kind, 'ownerId' in hit ? hit.ownerId : null, hit.id])}
                hit={hit}
              >
                {renderHit(hit)}
              </ResourceRow>
            ))}
          </ul>
        ) : (
          <Empty>
            <EmptyHeader>
              <EmptyTitle>{m.no_accessible_matches()}</EmptyTitle>
              <EmptyDescription>{m.search_try_shorter()}</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ))}
    </div>
  )
}
