import * as m from '@/app/i18n/generated/messages.js'
import { useCallback, useId, useRef, useState } from 'react'
import {
  getCoreRowModel,
  getFilteredRowModel,
  useReactTable,
  type ColumnDef,
} from '@tanstack/react-table'
import { useVirtualizer } from '@tanstack/react-virtual'
import { parseChatExport } from '../../../../infrastructure/integrations/line/messaging/chat/chat-export.browser'
import { Input } from '@/shadcn/components/ui/input'

type Message = ReturnType<typeof parseChatExport>[number]

const columns: ColumnDef<Message>[] = [
  { accessorKey: 'date' },
  { accessorKey: 'time' },
  { accessorKey: 'sender' },
  { accessorKey: 'text' },
]

/** Keep the parsed transcript on the device and discard results from superseded reads. */
export function ChatImport() {
  const [messages, setMessages] = useState<Message[]>([])
  const [filter, setFilter] = useState('')
  const [status, setStatus] = useState('')
  const revision = useRef(0)
  const scroll = useRef<HTMLDivElement>(null)
  const filterId = useId()
  const table = useReactTable({
    data: messages,
    columns,
    state: { globalFilter: filter.trim() },
    globalFilterFn: 'includesString',
    getColumnCanGlobalFilter: () => true,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
  })
  const rows = table.getRowModel().rows
  const windowed = rows.length > 50
  const virtual = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scroll.current,
    getItemKey: useCallback((index: number) => rows[index]!.id, [rows]),
    estimateSize: () => 64,
    overscan: 8,
    enabled: windowed,
    useAnimationFrameWithResizeObserver: true,
  })
  const visible = windowed
    ? virtual.getVirtualItems().map((item) => ({ index: item.index, start: item.start }))
    : rows.map((_, index) => ({ index, start: undefined }))

  return (
    <section className="grid min-w-0 gap-3">
      <h1>{m.chat_history_import_preview()}</h1>
      <label>
        {m.select_line_chat_txt()}
        <Input
          type="file"
          accept=".txt,text/plain"
          onChange={async (event) => {
            const version = ++revision.current
            const file = event.target.files?.[0]
            setMessages([])
            setFilter('')
            setStatus('')
            if (!file) return
            if (file.size > 5 * 1024 * 1024) {
              setStatus(m.chat_file_too_large())
              return
            }
            setStatus(m.chat_reading_file())
            try {
              const parsed = parseChatExport(await file.text())
              if (version !== revision.current) return
              setMessages(parsed)
              setStatus(parsed.length ? '' : m.chat_no_messages())
            } catch {
              if (version === revision.current) setStatus(m.chat_read_failed())
            }
          }}
        />
      </label>
      {messages.length > 0 && (
        <div className="grid gap-2">
          <label htmlFor={filterId}>{m.filter_messages()}</label>
          <Input
            id={filterId}
            type="search"
            placeholder={m.filter_conversation_fields()}
            value={filter}
            onChange={(event) => {
              scroll.current?.scrollTo({ top: 0 })
              setFilter(event.target.value)
            }}
          />
        </div>
      )}
      <p role="status">
        {messages.length > 0
          ? m.chat_matches({ matched: rows.length, total: messages.length })
          : status}
      </p>
      {rows.length > 0 && (
        <div
          ref={scroll}
          role={windowed ? 'region' : undefined}
          aria-label={windowed ? m.scrollable_chat_messages() : undefined}
          tabIndex={windowed ? 0 : undefined}
          className={windowed ? 'max-h-[65vh] overflow-auto' : undefined}
          onKeyDown={(event) => {
            if (!windowed || event.target !== event.currentTarget || event.key !== 'End') return
            event.preventDefault()
            virtual.scrollToEnd()
          }}
        >
          <ol
            className="relative"
            style={windowed ? { height: virtual.getTotalSize() } : undefined}
          >
            {visible.map(({ index, start }) => {
              const row = rows[index]!
              const { date, time, sender, text } = row.original
              return (
                <li
                  key={row.id}
                  data-index={index}
                  ref={windowed ? virtual.measureElement : undefined}
                  aria-posinset={index + 1}
                  aria-setsize={rows.length}
                  className="grid gap-1 border-b py-2 text-sm"
                  style={
                    start === undefined
                      ? undefined
                      : {
                          position: 'absolute',
                          top: 0,
                          insetInline: 0,
                          transform: `translateY(${start}px)`,
                        }
                  }
                >
                  <div className="break-words text-muted-foreground">
                    {date} {time}　{sender}
                  </div>
                  <span className="whitespace-pre-wrap break-words">{text}</span>
                </li>
              )
            })}
          </ol>
        </div>
      )}
    </section>
  )
}
