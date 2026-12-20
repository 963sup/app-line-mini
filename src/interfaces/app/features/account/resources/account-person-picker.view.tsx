import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import { Input } from '@/interfaces/shadcn/components/ui/input'
import { useState } from 'react'
import { useDebouncedValue } from '@tanstack/react-pacer/debouncer'
import { useQuery } from '@tanstack/react-query'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import { searchTermLimit } from '../../../../../contexts/governance/contracts/iam-client.api'
import { searchOptions } from './account-search-options.model'

/** Only an explicit directory choice can become the target of a grant. */
export function PersonPicker({
  subject,
  label,
  value,
  onSelect,
  disabled,
}: {
  subject: string
  label: string
  value: string
  onSelect: (value: string) => void
  disabled: boolean
}) {
  const [text, setText] = useState('')
  const [selected, setSelected] = useState('')
  const [term] = useDebouncedValue(text.trim(), { wait: 300 })
  const active = !!term && term === text.trim() && !value && !disabled
  const people = useQuery(searchOptions(subject, active ? term : '', undefined, true))
  return (
    <div className="grid gap-2">
      <label>
        {label}
        <Input
          autoComplete="off"
          placeholder={m.find_person_hint()}
          maxLength={searchTermLimit}
          disabled={disabled}
          value={value ? selected : text}
          onChange={(event) => {
            onSelect('')
            setText(event.target.value)
          }}
        />
      </label>
      {active &&
        (people.isError ? (
          <p role="alert">{failureText(people.error)}</p>
        ) : people.isPending ? (
          <p role="status">{m.loading()}</p>
        ) : people.data.length ? (
          <ul className="max-h-56 overflow-y-auto">
            {people.data.map((person) => (
              <li data-account={person.id} key={person.id}>
                <Button
                  type="button"
                  variant="ghost"
                  className="h-auto w-full justify-start whitespace-normal break-all text-left"
                  onClick={() => {
                    setText('')
                    setSelected(person.title)
                    onSelect(person.id)
                  }}
                >
                  {person.title}
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <p role="status">{m.nothing_matches()}</p>
        ))}
    </div>
  )
}
