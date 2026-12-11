import { Bookmark, Ellipsis, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '@/shadcn/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shadcn/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/shadcn/components/ui/dropdown-menu'
import { Input } from '@/shadcn/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select'
import {
  isSearchKind,
  isSearchSort,
  searchKinds,
  searchTermLimit,
  type SearchHit,
  type SearchSort,
} from '../../../../contexts/explore/contracts/client'

type SearchSettings = { term: string; sort: SearchSort; kind?: SearchHit['kind'] }
type SavedSearch = SearchSettings & { id: string; name: string }
type Panel = 'save' | 'saved' | 'advanced' | 'help'
export type SearchOptions = Omit<SearchSettings, 'term'> & {
  onChange: (settings: SearchSettings) => void
}

const sortLabels = { 'best-match': '最符合', 'name-asc': '名稱 A–Z', 'name-desc': '名稱 Z–A' }
const kindLabels = { account: '帳戶', organization: '組織', repository: '儲存庫', project: '專案' }
const panelTitles = {
  save: '儲存搜尋',
  saved: '已儲存的搜尋',
  advanced: '進階搜尋',
  help: '搜尋說明',
}

function readSavedSearches(key: string): SavedSearch[] {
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
  const [saved, setSaved] = useState<SavedSearch[]>([])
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
      setError('無法讀取此瀏覽器中的已儲存搜尋。')
    }
  }, [storageKey])

  function persist(next: SavedSearch[]) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(next))
      setError('')
      setSaved(next)
      return true
    } catch {
      setError('此瀏覽器無法儲存搜尋。')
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
          資源類型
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
            <NativeSelectOption value="">所有類型</NativeSelectOption>
            {searchKinds.map((kind) => (
              <NativeSelectOption key={kind} value={kind}>
                {kindLabels[kind]}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </label>
        <label className="grid gap-1 text-sm">
          排序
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
          儲存搜尋
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={<Button variant="outline" size="icon" aria-label="更多搜尋工具" />}
          >
            <Ellipsis aria-hidden="true" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => open('saved')}>已儲存的搜尋</DropdownMenuItem>
            <DropdownMenuItem onClick={() => open('advanced')}>進階搜尋</DropdownMenuItem>
            <DropdownMenuItem onClick={() => open('help')}>搜尋說明</DropdownMenuItem>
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
                <DialogDescription>保留關鍵字、排序和資源類型，方便下次使用。</DialogDescription>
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
                    persist([...saved, { ...settings, id: crypto.randomUUID(), name: name.trim() }])
                  ) {
                    setPanel(null)
                  }
                }}
              >
                {panel === 'save' && (
                  <label className="grid gap-1 text-sm">
                    名稱
                    <Input
                      required
                      maxLength={50}
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                    />
                  </label>
                )}
                <label className="grid gap-1 text-sm">
                  關鍵字
                  <Input
                    maxLength={searchTermLimit}
                    required={panel === 'save'}
                    value={draft.term}
                    onChange={(event) => setDraft({ ...draft, term: event.target.value })}
                  />
                </label>
                {panel === 'advanced' && (
                  <label className="grid gap-1 text-sm">
                    資源類型
                    <NativeSelect
                      value={draft.kind ?? ''}
                      onChange={(event) => {
                        const kind = event.target.value
                        setDraft({ ...draft, kind: isSearchKind(kind) ? kind : undefined })
                      }}
                    >
                      <NativeSelectOption value="">不限類型</NativeSelectOption>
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
                    取消
                  </Button>
                  <Button
                    type="submit"
                    disabled={panel === 'save' && (!name.trim() || !draft.term.trim())}
                  >
                    {panel === 'save' ? '建立已儲存搜尋' : '套用搜尋'}
                  </Button>
                </DialogFooter>
              </form>
            )}
            {panel === 'saved' &&
              (saved.length ? (
                <ul className="grid max-h-72 gap-2 overflow-auto">
                  {saved.map(({ id, name, term, sort, kind }) => (
                    <li key={id} className="flex items-center justify-between gap-2 border-b pb-2">
                      <Button
                        variant="ghost"
                        className="h-auto min-w-0 flex-1 justify-start whitespace-normal text-left"
                        onClick={() => {
                          options.onChange({ term, sort, kind })
                          setPanel(null)
                        }}
                      >
                        <span className="min-w-0 wrap-break-word">
                          {name}
                          <span className="block text-xs text-muted-foreground">{term}</span>
                        </span>
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={'刪除 ' + name}
                        onClick={() => persist(saved.filter((item) => item.id !== id))}
                      >
                        <Trash2 aria-hidden="true" />
                      </Button>
                    </li>
                  ))}
                </ul>
              ) : (
                !error && <p className="text-sm text-muted-foreground">尚未儲存搜尋。</p>
              ))}
            {panel === 'help' && (
              <DialogDescription>
                依名稱搜尋可存取的帳戶、組織、儲存庫和專案。最符合排序會優先顯示完全相同的名稱，其次是以關鍵字開頭的名稱。需要限定資源類型時，可使用進階搜尋。
              </DialogDescription>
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
