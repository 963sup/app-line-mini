import { refreshFamilies } from '../../../query/query-refresh.model'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import { Input } from '@/interfaces/shadcn/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/interfaces/shadcn/components/ui/native-select'
import { Popover, PopoverContent, PopoverTrigger } from '@/interfaces/shadcn/components/ui/popover'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import { generateIterationOptions } from '../../../../../contexts/collaboration/contracts/project-client.api.ts'
import type {
  FieldAction,
  ProjectField,
  ProjectFieldKind,
  ProjectFieldValue,
  ProjectItem,
} from '../../../../../contexts/collaboration/contracts/project-client.api.ts'
import { run } from '../../../../../contexts/collaboration/adapters/inbound/functions/project/project-field/manage-fields.functions'
import { projectKeys } from '../project-query-keys.model'
import type { ProjectScope } from '../project-query-keys.model'

function useFieldMutation(scope: ProjectScope, onSaved: () => void) {
  const cache = useQueryClient()
  return useMutation({
    mutationFn: async (command: FieldAction) => {
      const result = await run({ data: { ...command, subject: scope.subject } })
      if (result.status !== 'ok') throw result
    },
    onSuccess: async () => {
      await refreshFamilies(cache, [projectKeys.list(scope.subject, scope.ownerId)])
      onSaved()
    },
  })
}

export function AddProjectField({ scope }: { scope: ProjectScope }) {
  const [open, setOpen] = useState(false)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger render={<Button variant="ghost" size="sm" />}>
        <Plus aria-hidden />
        {m.add_field()}
      </PopoverTrigger>
      <PopoverContent align="end">
        <FieldForm scope={scope} onSaved={() => setOpen(false)} />
      </PopoverContent>
    </Popover>
  )
}

function FieldForm({ scope, onSaved }: { scope: ProjectScope; onSaved: () => void }) {
  const [id] = useState(() => crypto.randomUUID())
  const [name, setName] = useState('')
  const [kind, setKind] = useState<ProjectFieldKind | 'status'>('text')
  const [options, setOptions] = useState('')
  const [defaultOptionId, setDefaultOptionId] = useState('')
  const [periods, setPeriods] = useState<ProjectField['options']>([])
  const mutation = useFieldMutation(scope, onSaved)
  const choices = options
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry, index) => ({ id: 'option-' + (index + 1), name: entry }))
  return (
    <form
      className="grid gap-2"
      onSubmit={(event) => {
        event.preventDefault()
        if (!name.trim() || mutation.isPending) return
        mutation.mutate({
          action: 'create',
          projectId: scope.projectId,
          field: {
            id,
            name: name.trim(),
            kind: kind === 'status' ? 'single-select' : kind,
            ...(kind === 'status' ? { role: 'status' as const } : {}),
            ...((kind === 'status' || kind === 'single-select') &&
            defaultOptionId &&
            choices.some((option) => option.id === defaultOptionId)
              ? { defaultOptionId }
              : {}),
            options:
              kind === 'iteration'
                ? periods.map((p) => ({ ...p, name: p.name.trim() }))
                : kind === 'single-select' || kind === 'status'
                  ? choices
                  : [],
          },
        })
      }}
    >
      <label>
        {m.field_name()}
        <Input
          required
          maxLength={128}
          disabled={mutation.isPending}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      <label>
        {m.field_type()}
        <NativeSelect
          value={kind}
          disabled={mutation.isPending}
          onChange={(event) => {
            const value = event.target.value
            if (value === 'status') {
              setKind(value)
              setName('Status')
              setOptions('Todo, In progress, Done')
              return
            }
            if (
              value === 'text' ||
              value === 'number' ||
              value === 'date' ||
              value === 'single-select' ||
              value === 'iteration'
            )
              setKind(value)
          }}
        >
          <NativeSelectOption value="text">Text</NativeSelectOption>
          <NativeSelectOption value="number">Number</NativeSelectOption>
          <NativeSelectOption value="date">Date</NativeSelectOption>
          <NativeSelectOption value="single-select">Single select</NativeSelectOption>
          <NativeSelectOption value="status">Status</NativeSelectOption>
          <NativeSelectOption value="iteration">Iteration</NativeSelectOption>
        </NativeSelect>
      </label>
      {(kind === 'single-select' || kind === 'status') && (
        <label>
          {m.comma_separated_options()}
          <Input
            required
            disabled={mutation.isPending}
            value={options}
            onChange={(event) => {
              setOptions(event.target.value)
              setDefaultOptionId('')
            }}
            placeholder="Todo, In progress, Done"
          />
        </label>
      )}
      {(kind === 'single-select' || kind === 'status') && (
        <DefaultOption
          options={choices}
          value={defaultOptionId}
          onChange={setDefaultOptionId}
          disabled={mutation.isPending}
        />
      )}
      {kind === 'iteration' && (
        <PeriodFields periods={periods} setPeriods={setPeriods} disabled={mutation.isPending} />
      )}
      <Button
        type="submit"
        disabled={mutation.isPending || !name.trim() || (kind === 'iteration' && !periods.length)}
      >
        {m.save_field()}
      </Button>
      {mutation.isError && <p role="alert">{failureText(mutation.error)}</p>}
    </form>
  )
}

function DefaultOption({
  options,
  value,
  onChange,
  disabled,
}: {
  options: ProjectField['options']
  value: string
  onChange: (id: string) => void
  disabled: boolean
}) {
  return (
    <label>
      {m.field_default_option()}
      <NativeSelect
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
      >
        <NativeSelectOption value="">{m.not_set()}</NativeSelectOption>
        {options.map((option) => (
          <NativeSelectOption key={option.id} value={option.id}>
            {option.name}
          </NativeSelectOption>
        ))}
      </NativeSelect>
    </label>
  )
}

function PeriodFields({
  periods,
  setPeriods,
  disabled,
}: {
  periods: ProjectField['options']
  setPeriods: (options: ProjectField['options']) => void
  disabled: boolean
}) {
  const [startOn, setStartOn] = useState('')
  const [duration, setDuration] = useState(14)
  const generated = generateIterationOptions(startOn, duration, [
    'preview-1',
    'preview-2',
    'preview-3',
  ])
  return (
    <div className="grid gap-2">
      <div className="grid gap-1 rounded border p-2">
        <label>
          {m.iteration_series_start()}
          <Input
            type="date"
            value={startOn}
            disabled={disabled}
            onChange={(event) => setStartOn(event.target.value)}
          />
        </label>
        <label>
          {m.iteration_duration()}
          <Input
            type="number"
            min={1}
            max={366}
            value={duration}
            disabled={disabled}
            onChange={(event) => setDuration(Number(event.target.value))}
          />
        </label>
        <Button
          type="button"
          variant="outline"
          disabled={disabled || !generated.length || periods.length > 47}
          onClick={() => {
            const additions = generateIterationOptions(
              startOn,
              duration,
              Array.from({ length: 3 }, () => crypto.randomUUID()),
              periods.length + 1,
            )
            const names = new Set(periods.map((period) => period.name.toLowerCase()))
            for (const period of additions) {
              while (names.has(period.name.toLowerCase())) period.name += ' +'
              names.add(period.name.toLowerCase())
            }
            setPeriods([...periods, ...additions])
          }}
        >
          {m.generate_iterations()}
        </Button>
      </div>
      {periods.map((period, index) => {
        const update = (patch: Partial<typeof period>) =>
          setPeriods(periods.map((p) => (p.id === period.id ? { ...p, ...patch } : p)))
        return (
          <fieldset key={period.id} className="grid gap-1 rounded border p-2">
            <label>
              {m.field_option({ number: index + 1 })}
              <Input
                required
                maxLength={128}
                value={period.name}
                disabled={disabled}
                onChange={(event) => update({ name: event.target.value })}
              />
            </label>
            <label>
              {m.iteration_start()}
              <Input
                type="date"
                required
                value={period.startOn ?? ''}
                disabled={disabled}
                onChange={(event) => update({ startOn: event.target.value })}
              />
            </label>
            <label>
              {m.iteration_end()}
              <Input
                type="date"
                required
                value={period.endOn ?? ''}
                disabled={disabled}
                onChange={(event) => update({ endOn: event.target.value })}
              />
            </label>
            <Button
              type="button"
              variant="outline"
              disabled={disabled || periods.length <= 1}
              onClick={() => setPeriods(periods.filter((p) => p.id !== period.id))}
            >
              {m.remove_field_option({ name: period.name })}
            </Button>
          </fieldset>
        )
      })}
      <Button
        type="button"
        variant="outline"
        disabled={disabled || periods.length >= 50}
        onClick={() =>
          setPeriods([...periods, { id: crypto.randomUUID(), name: '', startOn: '', endOn: '' }])
        }
      >
        {m.add_iteration()}
      </Button>
    </div>
  )
}

/** Edits the current definition, independently of any Item's field value. */
export function EditProjectField({ field, scope }: { field: ProjectField; scope: ProjectScope }) {
  const [open, setOpen] = useState(false)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger render={<Button variant="ghost" size="sm" className="max-w-full truncate" />}>
        {field.name}
      </PopoverTrigger>
      <PopoverContent align="start" className="max-h-[70vh] overflow-auto">
        {open && <FieldDefinitionForm field={field} scope={scope} onSaved={() => setOpen(false)} />}
      </PopoverContent>
    </Popover>
  )
}

function FieldDefinitionForm({
  field,
  scope,
  onSaved,
}: {
  field: ProjectField
  scope: ProjectScope
  onSaved: () => void
}) {
  const [name, setName] = useState(field.name)
  const [options, setOptions] = useState(field.options)
  const [defaultOptionId, setDefaultOptionId] = useState(field.defaultOptionId ?? '')
  const removed = field.options
    .filter((option) => !options.some((current) => current.id === option.id))
    .map((option) => option.id)
  const [version] = useState(field.version)
  const [confirm, setConfirm] = useState(false)
  const mutation = useFieldMutation(scope, onSaved)
  const target = { projectId: scope.projectId, fieldId: field.id, expectedVersion: version }
  return (
    <form
      className="grid gap-2"
      onSubmit={(event) => {
        event.preventDefault()
        if (mutation.isPending || confirm) return
        mutation.mutate({
          action: 'update',
          ...target,
          name: name.trim(),
          options: options.map((option) => ({ ...option, name: option.name.trim() })),
          ...(removed.length && { removeOptionIds: removed }),
          ...(field.kind === 'single-select' && {
            defaultOptionId: options.some((option) => option.id === defaultOptionId)
              ? defaultOptionId
              : null,
          }),
        })
      }}
    >
      <label>
        {m.field_name()}
        <Input
          required
          maxLength={128}
          value={name}
          disabled={mutation.isPending || confirm}
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      {field.kind === 'iteration' && (
        <PeriodFields
          periods={options}
          setPeriods={setOptions}
          disabled={mutation.isPending || confirm}
        />
      )}
      {field.kind !== 'iteration' &&
        options.map((option, index) => (
          <div key={option.id} className="grid gap-1">
            <label>
              {m.field_option({ number: index + 1 })}
              <Input
                required
                maxLength={128}
                value={option.name}
                disabled={mutation.isPending || confirm}
                onChange={(event) =>
                  setOptions(
                    options.map((entry) =>
                      entry.id === option.id ? { ...entry, name: event.target.value } : entry,
                    ),
                  )
                }
              />
            </label>
            <Button
              type="button"
              variant="outline"
              disabled={mutation.isPending || confirm || options.length <= 1}
              onClick={() => {
                setOptions(options.filter((entry) => entry.id !== option.id))
                if (defaultOptionId === option.id) setDefaultOptionId('')
              }}
            >
              {m.remove_field_option({ name: option.name })}
            </Button>
          </div>
        ))}
      {field.kind === 'single-select' && (
        <DefaultOption
          options={options}
          value={defaultOptionId}
          onChange={setDefaultOptionId}
          disabled={mutation.isPending || confirm}
        />
      )}
      {removed.length > 0 && <p role="status">{m.removed_options_warning()}</p>}
      {field.kind === 'single-select' && (
        <Button
          type="button"
          variant="outline"
          disabled={mutation.isPending || confirm || options.length >= 50}
          onClick={() => setOptions([...options, { id: crypto.randomUUID(), name: '' }])}
        >
          {m.add_field_option()}
        </Button>
      )}
      <Button type="submit" disabled={mutation.isPending || confirm || !name.trim()}>
        {m.save_field()}
      </Button>
      <Button
        type="button"
        variant="outline"
        disabled={mutation.isPending}
        onClick={() =>
          confirm ? mutation.mutate({ action: 'delete', ...target }) : setConfirm(true)
        }
      >
        {confirm ? m.confirm_delete() : m.delete_field()}
      </Button>
      {confirm && (
        <>
          <p role="status">{m.delete_field_warning()}</p>
          <Button
            type="button"
            variant="outline"
            disabled={mutation.isPending}
            onClick={() => setConfirm(false)}
          >
            {m.cancel()}
          </Button>
        </>
      )}
      {mutation.isError && <p role="alert">{failureText(mutation.error)}</p>}
    </form>
  )
}

export function ProjectFieldCell({
  field,
  item,
  scope,
}: {
  field: ProjectField
  item: ProjectItem
  scope?: ProjectScope
}) {
  const [open, setOpen] = useState(false)
  const current = item.fieldValues?.find((entry) => entry.fieldId === field.id)
  const value = current?.value
  const label =
    field.kind === 'single-select' || field.kind === 'iteration'
      ? field.options.find((option) => option.id === value)?.name
      : value
  if (!scope) return <span>{label ?? '—'}</span>
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={<Button variant="ghost" size="sm" className="w-full justify-start truncate" />}
        aria-label={item.title + '：' + field.name}
      >
        {label ?? '—'}
      </PopoverTrigger>
      <PopoverContent align="start">
        {open && (
          <ValueForm
            scope={scope}
            itemId={item.id}
            field={field}
            current={current}
            onSaved={() => setOpen(false)}
          />
        )}
      </PopoverContent>
    </Popover>
  )
}

function ValueForm({
  scope,
  itemId,
  field,
  current,
  onSaved,
}: {
  scope: ProjectScope
  itemId: string
  field: ProjectField
  current?: ProjectFieldValue
  onSaved: () => void
}) {
  const [value, setValue] = useState(String(current?.value ?? ''))
  const [version] = useState(current?.version ?? 0)
  const mutation = useFieldMutation(scope, onSaved)
  return (
    <form
      className="grid gap-2"
      onSubmit={(event) => {
        event.preventDefault()
        if (mutation.isPending) return
        mutation.mutate({
          action: 'setValue',
          projectId: scope.projectId,
          itemId,
          fieldId: field.id,
          expectedVersion: version,
          value: value === '' ? null : field.kind === 'number' ? Number(value) : value,
        })
      }}
    >
      <label>
        {field.name}
        {field.kind === 'single-select' || field.kind === 'iteration' ? (
          <NativeSelect
            value={value}
            disabled={mutation.isPending}
            onChange={(event) => setValue(event.target.value)}
          >
            <NativeSelectOption value="">{m.not_set()}</NativeSelectOption>
            {field.options.map((option) => (
              <NativeSelectOption key={option.id} value={option.id}>
                {option.name}
                {field.kind === 'iteration' && ' (' + option.startOn + ' – ' + option.endOn + ')'}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        ) : (
          <Input
            type={field.kind === 'text' ? 'text' : field.kind}
            step={field.kind === 'number' ? 'any' : undefined}
            maxLength={512}
            value={value}
            disabled={mutation.isPending}
            onChange={(event) => setValue(event.target.value)}
          />
        )}
      </label>
      <Button type="submit" disabled={mutation.isPending}>
        {m.save_field_value()}
      </Button>
      {mutation.isError && <p role="alert">{failureText(mutation.error)}</p>}
    </form>
  )
}
