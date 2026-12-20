import { formatDate } from '@/interfaces/app/i18n/i18n-formatting.model'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { Alert, AlertDescription } from '@/interfaces/shadcn/components/ui/alert'
import { Badge } from '@/interfaces/shadcn/components/ui/badge'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import { Card, CardContent, CardHeader } from '@/interfaces/shadcn/components/ui/card'
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from '@/interfaces/shadcn/components/ui/empty'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from '@/interfaces/shadcn/components/ui/input-group'
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from '@/interfaces/shadcn/components/ui/item'
import { NativeSelect, NativeSelectOption } from '@/interfaces/shadcn/components/ui/native-select'
import { Popover, PopoverContent, PopoverTrigger } from '@/interfaces/shadcn/components/ui/popover'
import { Spinner } from '@/interfaces/shadcn/components/ui/spinner'
import { ToggleGroup, ToggleGroupItem } from '@/interfaces/shadcn/components/ui/toggle-group'
import { useState } from 'react'
import type { ReactNode } from 'react'
import { Ellipsis, PanelsTopLeft, Search } from 'lucide-react'
import { useProjectList } from './project-queries.model'
import { CreateProjectForm } from './project-create-project-form.view'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'

export function OwnerProjects({
  ownerId,
  subject,
  heading: Heading = 'h1',
  create,
  dismissCreate,
  renderProject,
  renderSettings,
}: {
  ownerId: string
  subject: string
  heading?: 'h1' | 'h2'
  create?: boolean
  dismissCreate?: () => void
  renderProject: (number: number, title: string) => ReactNode
  renderSettings: (number: number) => ReactNode
}) {
  const query = useProjectList(subject, ownerId, { summaryOnly: true })
  const [search, setSearch] = useState('is:open')
  const [sort, setSort] = useState('updated')
  const words = search.trim().toLowerCase().split(/\s+/)
  const state = words.find((w) => w === 'is:open' || w === 'is:closed')
  const term = words.filter((w) => w !== 'is:open' && w !== 'is:closed').join(' ')
  const all = (query.data?.projects ?? []).filter((p) => p.title.toLowerCase().includes(term))
  const rows = all
    .filter((p) => !state || !!p.lifecycle?.closed === (state === 'is:closed'))
    .sort((a, b) =>
      sort === 'name'
        ? a.title.localeCompare(b.title)
        : sort === 'newest'
          ? b.number - a.number
          : (b.updatedAt ?? 0) - (a.updatedAt ?? 0) || b.number - a.number,
    )
  return (
    <div className="grid min-w-0 gap-4">
      <Heading className="mb-0! text-xl! font-semibold! tracking-tight">{m.projects_nav()}</Heading>
      <div className="flex flex-wrap items-center gap-3">
        <InputGroup className="min-w-40 flex-1">
          <InputGroupInput
            type="search"
            aria-label="Filter projects"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter projects"
          />
          <InputGroupAddon>
            <Search aria-hidden="true" />
          </InputGroupAddon>
        </InputGroup>
        {(subject === ownerId || query.data?.canCreate) && (
          <CreateProjectForm
            key={JSON.stringify([ownerId, create])}
            ownerId={ownerId}
            subject={subject}
            label="New project"
            initialOpen={create}
            onDismiss={dismissCreate}
          />
        )}
      </div>
      {query.isError ? (
        <Alert variant="destructive">
          <AlertDescription>{failureText(query.error)}</AlertDescription>
        </Alert>
      ) : query.isPending ? (
        <p role="status" className="flex items-center gap-2">
          <Spinner aria-hidden="true" />
          {m.loading_projects()}
        </p>
      ) : (
        <Card role="region" aria-label="Project list" className="min-w-0">
          <CardHeader className="flex flex-wrap items-center justify-between gap-3">
            <ToggleGroup
              aria-label="Project status"
              variant="outline"
              spacing={0}
              value={state ? [state] : []}
              onValueChange={([status]) => {
                if (status) setSearch([status, term].filter(Boolean).join(' '))
              }}
            >
              {(['open', 'closed'] as const).map((status) => (
                <ToggleGroupItem key={status} value={'is:' + status}>
                  {status === 'open' ? 'Open' : 'Closed'}{' '}
                  <Badge variant="secondary">
                    {all.filter((p) => !!p.lifecycle?.closed === (status === 'closed')).length}
                  </Badge>
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
            <label className="flex items-center gap-2 text-sm text-muted-foreground">
              Sort
              <NativeSelect
                aria-label="Sort projects"
                value={sort}
                onChange={(e) => setSort(e.target.value)}
              >
                <NativeSelectOption value="updated">Last updated</NativeSelectOption>
                <NativeSelectOption value="newest">Newest</NativeSelectOption>
                <NativeSelectOption value="name">Name</NativeSelectOption>
              </NativeSelect>
            </label>
          </CardHeader>
          <CardContent>
            {rows.length === 0 ? (
              <Empty>
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <PanelsTopLeft aria-hidden="true" />
                  </EmptyMedia>
                  <EmptyTitle>{m.no_matching_projects()}</EmptyTitle>
                </EmptyHeader>
              </Empty>
            ) : (
              <ItemGroup>
                {rows.map((p) => (
                  <Item key={p.id} role="listitem" variant="outline">
                    <ItemMedia variant="icon">
                      <PanelsTopLeft aria-hidden="true" />
                    </ItemMedia>
                    <ItemContent className="min-w-0">
                      <ItemTitle className="flex-wrap">
                        {renderProject(p.number, p.title)}
                        <Badge variant="outline">
                          {p.visibility?.visible ? 'Public' : 'Private'}
                        </Badge>
                      </ItemTitle>
                      <ItemDescription>
                        #{p.number}{' '}
                        {p.updatedAt && (
                          <>
                            · updated on{' '}
                            <time dateTime={new Date(p.updatedAt).toISOString()}>
                              {formatDate(p.updatedAt)}
                            </time>
                          </>
                        )}
                      </ItemDescription>
                    </ItemContent>
                    {(subject === ownerId || query.data.canCreate) && (
                      <ItemActions>
                        <Popover>
                          <PopoverTrigger
                            render={<Button variant="ghost" size="icon-sm" />}
                            aria-label={m.named_operations({ name: p.title })}
                          >
                            <Ellipsis aria-hidden="true" />
                          </PopoverTrigger>
                          <PopoverContent
                            align="end"
                            className="w-auto"
                            aria-label={m.named_operations({ name: p.title })}
                          >
                            {renderSettings(p.number)}
                          </PopoverContent>
                        </Popover>
                      </ItemActions>
                    )}
                  </Item>
                ))}
              </ItemGroup>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
