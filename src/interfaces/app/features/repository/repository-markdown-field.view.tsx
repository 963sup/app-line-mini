import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { useEffect, useId, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Textarea } from '@/interfaces/shadcn/components/ui/textarea'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import { RepositoryMarkdown } from './repository-markdown.view'

const maxMarkdownLength = 8192

function appendMention(text: string, id: string) {
  const token = '@{' + id + '}'
  const next = text ? text + ' ' + token : token
  return next.length <= maxMarkdownLength ? next : text
}

/** A source form field: preview does not change its submitted text or reset semantics. */
export function MarkdownField({
  id,
  label,
  name,
  value,
  defaultValue,
  onValueChange,
  required = true,
  disabled,
  renderMentionPicker,
}: {
  id?: string
  label: string
  name?: string
  value?: string
  defaultValue?: string
  onValueChange?: (text: string) => void
  required?: boolean
  disabled?: boolean
  renderMentionPicker?: (insert: (id: string) => void) => ReactNode
}) {
  const generatedId = useId()
  const ref = useRef<HTMLTextAreaElement>(null)
  const [preview, setPreview] = useState<string>()
  useEffect(() => {
    const form = ref.current?.form
    const reset = () => setPreview(undefined)
    form?.addEventListener('reset', reset)
    return () => form?.removeEventListener('reset', reset)
  }, [])
  const fieldId = id ?? generatedId
  return (
    <div className="grid gap-2">
      {renderMentionPicker &&
        !disabled &&
        renderMentionPicker((accountId) => {
          const field = ref.current
          if (!field) return
          const next = appendMention(field.value, accountId)
          if (onValueChange) onValueChange(next)
          else field.value = next
          if (preview !== undefined) setPreview(next)
        })}
      <label htmlFor={fieldId}>{label}</label>
      <Textarea
        ref={ref}
        id={fieldId}
        name={name}
        value={value}
        defaultValue={defaultValue}
        required={required}
        maxLength={maxMarkdownLength}
        disabled={disabled}
        onChange={(event) => {
          onValueChange?.(event.target.value)
          if (preview !== undefined) setPreview(event.target.value)
        }}
      />
      <Button
        type="button"
        variant="outline"
        size="sm"
        aria-expanded={preview !== undefined}
        onClick={() => setPreview(preview === undefined ? (ref.current?.value ?? '') : undefined)}
      >
        {m.markdown_preview()}
      </Button>
      {preview !== undefined && (
        <RepositoryMarkdown label={m.markdown_preview()} content={value ?? preview} />
      )}
    </div>
  )
}
