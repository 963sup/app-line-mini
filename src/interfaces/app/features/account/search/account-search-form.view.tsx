import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import { useFormatForAria } from '@tanstack/react-hotkeys'
import { useDebouncer } from '@tanstack/react-pacer/debouncer'
import { useEffect, useRef } from 'react'
import { Input } from '../../../../shadcn/components/ui/input'
import { searchTermLimit } from '../../../../../contexts/governance/contracts/iam-client.api'

/** Publish completed input only. An explicit repeat rereads the same authorized query. */
export function SearchForm({
  term,
  live,
  focusOnMount,
  label,
  onSearch,
  refetch,
}: {
  term: string
  live: boolean
  focusOnMount: boolean
  label: string
  onSearch: (term: string, replace?: boolean) => void
  refetch: () => void
}) {
  const input = useRef<HTMLInputElement>(null)
  const composing = useRef(false)
  const published = useRef(term)
  const search = useDebouncer(
    (text: string) => {
      if (text === term) return
      published.current = text
      onSearch(text, true)
    },
    { wait: 300 },
  )
  useEffect(() => {
    if (term === published.current) return
    search.cancel()
    published.current = term
    if (input.current) input.current.value = term
  }, [search, term])
  useEffect(() => {
    if (focusOnMount || (live && window.location.hash === '#search-input')) input.current?.focus()
  }, [live, focusOnMount])
  useEffect(() => () => search.cancel(), [search])
  const formatForAria = useFormatForAria()

  return (
    <form
      className="grid max-w-xl justify-items-start gap-2"
      onSubmit={(event) => {
        event.preventDefault()
        if (composing.current || !input.current) return
        search.cancel()
        const text = input.current.value.trim()
        if (text && text === term) refetch()
        else {
          published.current = text
          onSearch(text)
        }
      }}
    >
      <label className="grid w-full gap-1">
        {label}
        <Input
          ref={input}
          id={live && !focusOnMount ? 'search-input' : undefined}
          name="term"
          type="search"
          maxLength={searchTermLimit}
          defaultValue={term}
          aria-keyshortcuts={live ? formatForAria('Mod+K') : undefined}
          onCompositionStart={() => {
            composing.current = true
            search.cancel()
          }}
          onCompositionEnd={(event) => {
            composing.current = false
            if (live) search.maybeExecute(event.currentTarget.value.trim())
          }}
          onChange={(event) => {
            if (live && !composing.current) search.maybeExecute(event.target.value.trim())
          }}
        />
      </label>
      <Button type="submit">{m.search_button()}</Button>
    </form>
  )
}
