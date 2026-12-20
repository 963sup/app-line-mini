import { isSearchSort } from '../search-sort/account-search-sort.entry'
import type { SearchSort } from '../search-sort/account-search-sort.entry'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { Bookmark, Ellipsis, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/interfaces/shadcn/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/interfaces/shadcn/components/ui/dropdown-menu'
import { Input } from '@/interfaces/shadcn/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/interfaces/shadcn/components/ui/native-select'
import {
  isSearchKind,
  searchKinds,
  searchTermLimit,
} from '../../../../../contexts/governance/contracts/iam-client.api'
import type { SearchHit } from '../../../../../contexts/governance/contracts/iam-client.api'

type SearchSettings = { term: string; sort: SearchSort; kind?: SearchHit['kind'] }
type SavedSearch = SearchSettings & { id: string; name: string }
type Panel = 'save' | 'saved' | 'advanced' | 'help'
export type SearchOptions = Omit<SearchSettings, 'term'> & {
  onChange: (settings: SearchSettings) => void
}

const sortLabels = {
  get 'best-match'() {
    return m.label_best_match()
  },
  get 'name-asc'() {
    return m.label_name_a_z()
  },
  'name-desc': '名稱 Z–A',
}
const kindLabels = {
  get account() {
    return m.label_account()
  },
  get organization() {
    return m.organization()
  },
  get repository() {
    return m.repository()
  },
  project: '專案',
}
const panelTitles = {
  get save() {
    return m.save_search()
  },
  get saved() {
    return m.saved_searches()
  },
  get advanced() {
    return m.advanced_search()
  },
  get help() {
    return m.search_help()
  },
}

function readSavedSearches(key: string): Array<SavedSearch> {
  const data: unknown = JSON.parse(localStorage.getItem(key) ?? '[]')
  if (!Array.isArray(data)) return []
  return data.flatMap((entry: unknown) => {
    if (!entry || typeof entry !== 'object') return []
    const { id, name, term, sort, kind } = entry as Record<string, unknown>
    return typeof id === 'string' &&
      typeof name === 'string' &&
      name.trim().length > 0 &&
      name.length <= 50 &&
      typeof term === 'string' &&
      term.trim().length > 0 &&
      term.length <= searchTermLimit &&
      isSearchSort(sort) &&
      (kind === undefined || isSearchKind(kind))
      ? [{ id, name, term, sort, kind }]
      : []
  })
}

/** Saved searches stay in this browser, under the mounted viewer's storage key. */
export function SearchTools({
  subject,
  term,
  options,
}: {
  subject: string
  term: string
  options: SearchOptions
}) {
  const storageKey = 'search.saved:' + subject
  const [saved, setSaved] = useState<Array<SavedSearch>>([])
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState('')
  const [panel, setPanel] = useState<Panel | null>(null)
  const [name, setName] = useState('')
  const [draft, setDraft] = useState<SearchSettings>({
    term,
    sort: options.sort,
    kind: options.kind,
  })

  useEffect(() => {
    try {
      setSaved(readSavedSearches(storageKey))
      setLoaded(true)
    } catch {
      setError(m.search_preferences_read_failed())
    }
  }, [storageKey])

  function saveSearchPreferences(next: Array<SavedSearch>) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(next))
      setError('')
      setSaved(next)
      return true
    } catch {
      setError(m.search_preferences_write_failed())
      return false
    }
  }

  function open(next: Panel) {
    setName('')
    setDraft({ term, sort: options.sort, kind: options.kind })
    if (loaded) setError('')
    setPanel(next)
  }

  return (
    <>
      <div className="flex flex-wrap items-end gap-2">
        <label className="grid gap-1 text-sm">
          {m.resource_type()}
          <NativeSelect
            value={options.kind ?? ''}
            onChange={(event) => {
              const kind = event.target.value
              options.onChange({
                term,
                sort: options.sort,
                kind: isSearchKind(kind) ? kind : undefined,
              })
            }}
          >
            <NativeSelectOption value="">{m.all_types()}</NativeSelectOption>
            {searchKinds.map((kind) => (
              <NativeSelectOption key={kind} value={kind}>
                {kindLabels[kind]}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </label>
        <label className="grid gap-1 text-sm">
          {m.sort()}
          <NativeSelect
            value={options.sort}
            onChange={(event) => {
              const sort = event.target.value
              if (isSearchSort(sort)) options.onChange({ term, kind: options.kind, sort })
            }}
          >
            {Object.entries(sortLabels).map(([value, label]) => (
              <NativeSelectOption key={value} value={value}>
                {label}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </label>
        <Button variant="outline" disabled={!term || !loaded} onClick={() => open('save')}>
          <Bookmark aria-hidden="true" />
          {m.save_search()}
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={<Button variant="outline" size="icon" aria-label={m.more_search_tools()} />}
          >
            <Ellipsis aria-hidden="true" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => open('saved')}>{m.saved_searches()}</DropdownMenuItem>
            <DropdownMenuItem onClick={() => open('advanced')}>
              {m.advanced_search()}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => open('help')}>{m.search_help()}</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        {options.kind && (
          <Button variant="ghost" onClick={() => options.onChange({ term, sort: options.sort })}>
            {kindLabels[options.kind]} ×
          </Button>
        )}
      </div>
      {error && !panel && (
        <p role="alert" className="text-sm">
          {error}
        </p>
      )}
      <Dialog
        open={panel !== null}
        onOpenChange={(isOpen) => {
          if (!isOpen) setPanel(null)
        }}
      >
        {panel && (
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{panelTitles[panel]}</DialogTitle>
              {panel === 'save' && (
                <DialogDescription>{m.saved_search_description()}</DialogDescription>
              )}
            </DialogHeader>
            {(panel === 'save' || panel === 'advanced') && (
              <form
                className="grid gap-3"
                onSubmit={(event) => {
                  event.preventDefault()
                  const settings = { ...draft, term: draft.term.trim() }
                  if (panel === 'advanced') {
                    options.onChange(settings)
                    setPanel(null)
                  } else if (
                    loaded &&
                    name.trim() &&
                    settings.term &&
                    saveSearchPreferences([
                      ...saved,
                      { ...settings, id: crypto.randomUUID(), name: name.trim() },
                    ])
                  ) {
                    setPanel(null)
                  }
                }}
              >
                {panel === 'save' && (
                  <label className="grid gap-1 text-sm">
                    {m.name()}
                    <Input
                      required
                      maxLength={50}
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                    />
                  </label>
                )}
                <label className="grid gap-1 text-sm">
                  {m.keyword()}
                  <Input
                    maxLength={searchTermLimit}
                    required={panel === 'save'}
                    value={draft.term}
                    onChange={(event) => setDraft({ ...draft, term: event.target.value })}
                  />
                </label>
                {panel === 'advanced' && (
                  <label className="grid gap-1 text-sm">
                    {m.resource_type()}
                    <NativeSelect
                      value={draft.kind ?? ''}
                      onChange={(event) => {
                        const kind = event.target.value
                        setDraft({ ...draft, kind: isSearchKind(kind) ? kind : undefined })
                      }}
                    >
                      <NativeSelectOption value="">{m.any_type()}</NativeSelectOption>
                      {searchKinds.map((kind) => (
                        <NativeSelectOption key={kind} value={kind}>
                          {kindLabels[kind]}
                        </NativeSelectOption>
                      ))}
                    </NativeSelect>
                  </label>
                )}
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setPanel(null)}>
                    {m.cancel()}
                  </Button>
                  <Button
                    type="submit"
                    disabled={panel === 'save' && (!name.trim() || !draft.term.trim())}
                  >
                    {panel === 'save' ? m.create_saved_search() : m.apply_search()}
                  </Button>
                </DialogFooter>
              </form>
            )}
            {panel === 'saved' &&
              (saved.length ? (
                <ul className="grid max-h-72 gap-2 overflow-auto">
                  {saved.map(({ id, name: itemName, term: itemTerm, sort, kind }) => (
                    <li key={id} className="flex items-center justify-between gap-2 border-b pb-2">
                      <Button
                        variant="ghost"
                        className="h-auto min-w-0 flex-1 justify-start whitespace-normal text-left"
                        onClick={() => {
                          options.onChange({ term: itemTerm, sort, kind })
                          setPanel(null)
                        }}
                      >
                        <span className="min-w-0 wrap-break-word">
                          {itemName}
                          <span className="block text-xs text-muted-foreground">{itemTerm}</span>
                        </span>
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={m.delete_named({ name: itemName })}
                        onClick={() =>
                          saveSearchPreferences(saved.filter((item) => item.id !== id))
                        }
                      >
                        <Trash2 aria-hidden="true" />
                      </Button>
                    </li>
                  ))}
                </ul>
              ) : (
                !error && <p className="text-sm text-muted-foreground">{m.no_saved_searches()}</p>
              ))}
            {panel === 'help' && (
              <DialogDescription>{m.resource_search_description()}</DialogDescription>
            )}
            {error && (
              <p role="alert" className="text-sm">
                {error}
              </p>
            )}
          </DialogContent>
        )}
      </Dialog>
    </>
  )
}
