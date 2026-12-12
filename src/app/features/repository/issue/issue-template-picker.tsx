import { useId, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { failureText } from '@/app/feedback/failure-text'
import { Button } from '@/shadcn/components/ui/button'
import { Field, FieldError, FieldLabel, FieldSet } from '@/shadcn/components/ui/field'
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select'
import { useIssueTemplates, type IssueTemplate } from '../issue-template/template-source'

export function IssueTemplatePicker({
  subject,
  apply,
}: {
  subject: string
  apply: (template: IssueTemplate) => Promise<void>
}) {
  const query = useIssueTemplates(subject)
  const pickerId = useId()
  const [id, select] = useState('')
  const template = query.data.find((row) => row.id === id)
  const run = useMutation({ mutationFn: async (selected: IssueTemplate) => apply(selected) })
  if (query.status === 'error') return <p role="alert">{failureText(query.error)}</p>
  if (query.status !== 'ready') return <p role="status">載入模板…</p>
  if (!query.data.length) return <p>請先在「工具 → 模板」儲存工序模板。</p>
  return (
    <FieldSet disabled={run.isPending}>
      <Field>
        <FieldLabel htmlFor={pickerId}>工序模板</FieldLabel>
        <NativeSelect
          id={pickerId}
          value={id}
          onChange={(e) => {
            select(e.target.value)
            run.reset()
          }}
        >
          <NativeSelectOption value="">選擇工序模板</NativeSelectOption>
          {query.data.map((row) => (
            <NativeSelectOption key={row.id} value={row.id}>
              {row.name}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </Field>
      {template && (
        <ol className="list-decimal pl-6">
          {template.titles.map((title, i) => (
            <li key={i}>{title}</li>
          ))}
        </ol>
      )}
      <Button
        size="sm"
        variant="outline"
        type="button"
        className="w-fit"
        disabled={!template || run.isPending || run.isSuccess}
        onClick={() => template && run.mutate(template)}
      >
        插入工序
      </Button>
      {run.isError && <FieldError>{failureText(run.error)}</FieldError>}
      {run.isSuccess && <p role="status">已將工序加入此合約項。</p>}
    </FieldSet>
  )
}
